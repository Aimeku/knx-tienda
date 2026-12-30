// Precios para la cuenta que ha iniciado sesión.
//
// El catálogo y las fichas de producto son iguales para todo el mundo (así Vercel
// puede guardarlos en caché y no se consulta Supabase en cada visita, sobre todo
// de robots). Los precios solo los ven las cuentas aprobadas: el navegador los pide
// aquí después de cargar la página, y solo si hay sesión iniciada.
//
//   GET /api/precios?ids=<id>,<id>,...   tarjetas del catálogo (máx. 60)
//   GET /api/precios?producto=<id>       ficha de producto (con sus variantes)
//
// Respuesta privada (nunca en caché). Los importes salen ya formateados, con la
// misma cuenta que antes se hacía al pintar la página.
import type { APIRoute } from 'astro';
import { supabaseAdmin } from '../../lib/supabase';
import { COMPRAS_ACTIVAS, conIva, formatoPrecio } from '../../lib/tienda';
import { descuentoDeCuenta, conDescuento } from '../../lib/pedidos';

export const prerender = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_IDS = 60;

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });

export type PrecioProducto = {
  tienePrecio: boolean;
  importe?: string; // neto (sin IVA), con el descuento de la cuenta si lo tiene
  antes?: string; // neto sin descuento (solo si hay descuento)
  conIva?: string; // con IVA (y descuento), para «… IVA incluido»
  precioIva?: number; // con IVA sin descuento: lo que guarda el carrito (el servidor lo recalcula al pedir)
};

export const GET: APIRoute = async ({ url, locals }) => {
  const usuario = locals.user;
  if (!COMPRAS_ACTIVAS || !usuario) return responder({ estado: 'anonimo' });

  const productoId = url.searchParams.get('producto');
  const ids = productoId
    ? [productoId]
    : [...new Set((url.searchParams.get('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
  if (ids.length === 0 || ids.length > MAX_IDS || !ids.every((id) => UUID.test(id))) {
    return responder({ error: 'Petición no válida' }, 400);
  }

  // Todo a la vez para que el precio salga cuanto antes (nada sale de aquí si la
  // cuenta no está aprobada).
  const [{ data: perfil }, { data: filas, error }, resVariantes] = await Promise.all([
    supabaseAdmin.from('perfiles').select('estado, codigo_descuento').eq('id', usuario.id).maybeSingle(),
    supabaseAdmin.from('productos').select('id, precio, precio_oferta').in('id', ids).eq('activo', true),
    productoId ? supabaseAdmin.from('producto_variantes').select('id, precio_extra').eq('producto_id', productoId) : null,
  ]);
  if (perfil?.estado !== 'aprobado') return responder({ estado: 'pendiente' });
  if (error) return responder({ error: 'No se pudieron cargar los precios' }, 500);

  const descuento = await descuentoDeCuenta(perfil.codigo_descuento);

  const precios: Record<string, PrecioProducto> = {};
  for (const f of filas ?? []) {
    const base = Number(f.precio_oferta ?? f.precio);
    if (!(base > 0)) {
      precios[f.id] = { tienePrecio: false };
      continue;
    }
    const precioIva = conIva(base);
    precios[f.id] = descuento
      ? {
          tienePrecio: true,
          importe: formatoPrecio(conDescuento(base, descuento.porcentaje)),
          antes: formatoPrecio(base),
          conIva: formatoPrecio(conDescuento(precioIva, descuento.porcentaje)),
          precioIva,
        }
      : { tienePrecio: true, importe: formatoPrecio(base), conIva: formatoPrecio(precioIva), precioIva };
  }

  // En la ficha: sobreprecio de cada variante, con IVA (como lo guardaba antes el botón del carrito).
  let variantes: Record<string, number> | undefined;
  if (productoId) {
    variantes = Object.fromEntries((resVariantes?.data ?? []).map((v) => [v.id, conIva(Number(v.precio_extra) || 0)]));
  }

  return responder({
    estado: 'aprobado',
    descuento: descuento ? `-${descuento.porcentaje.toLocaleString('es-ES')} %` : null,
    precios,
    ...(variantes ? { variantes } : {}),
  });
};
