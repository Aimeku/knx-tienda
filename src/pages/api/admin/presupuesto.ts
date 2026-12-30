// Solo administrador: convierte el carrito en un enlace que abre Taurix (el programa
// de gestión) con un presupuesto nuevo ya relleno. No crea ningún pedido, no manda
// correos y no guarda nada: el presupuesto se revisa y se guarda en Taurix.
//
// Los datos van en el fragmento (#) del enlace, que el navegador no envía a ningún
// servidor. Taurix busca cada referencia en su catálogo y pone su propio precio; el
// de aquí (PVP sin IVA) solo se usa si allí no encuentra el producto.
import type { APIRoute } from 'astro';
import { supabaseAdmin } from '../../../lib/supabase';
import { esAdmin } from '../../../lib/admin';

export const prerender = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LINEAS = 200;

// TAURIX_URL (opcional): para probar contra otra versión de Taurix.
const TAURIX = (import.meta.env.TAURIX_URL as string | undefined) || 'https://taurix.es/app/';

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });

const redondear = (n: number) => Math.round(n * 100) / 100;

export const POST: APIRoute = async ({ request, locals }) => {
  if (!esAdmin(locals.user?.email)) return responder({ error: 'No autorizado.' }, 403);

  const cuerpo = await request.json().catch(() => null);
  const items = cuerpo?.items;
  if (!Array.isArray(items) || items.length === 0) return responder({ error: 'El carrito está vacío.' }, 400);
  if (items.length > MAX_LINEAS) return responder({ error: `Demasiadas líneas (máximo ${MAX_LINEAS}).` }, 400);

  const pedidos = items.map((i) => ({
    productoId: String(i?.productoId ?? ''),
    varianteId: i?.varianteId ? String(i.varianteId) : null,
    cantidad: Math.min(9999, Math.max(1, Math.floor(Number(i?.cantidad) || 1))),
  }));
  if (!pedidos.every((p) => UUID.test(p.productoId) && (!p.varianteId || UUID.test(p.varianteId)))) {
    return responder({ error: 'Hay un producto no válido en el carrito.' }, 400);
  }

  const idsVariantes = [...new Set(pedidos.flatMap((p) => p.varianteId ?? []))];
  const [productos, variantes] = await Promise.all([
    supabaseAdmin
      .from('productos')
      .select('id, nombre, sku, precio, precio_oferta')
      .in('id', [...new Set(pedidos.map((p) => p.productoId))])
      .eq('activo', true),
    idsVariantes.length
      ? supabaseAdmin.from('producto_variantes').select('id, producto_id, nombre, sku_variante, precio_extra').in('id', idsVariantes)
      : { data: [], error: null },
  ]);
  if (productos.error || variantes.error) {
    return responder({ error: 'No se pudieron leer los productos. Inténtalo de nuevo.' }, 500);
  }

  const lineas = [];
  for (const p of pedidos) {
    const producto = productos.data.find((x) => x.id === p.productoId);
    if (!producto) return responder({ error: 'Uno de los productos ya no está disponible. Quítalo del carrito.' }, 400);
    const variante = p.varianteId ? variantes.data?.find((v) => v.id === p.varianteId && v.producto_id === producto.id) : null;
    if (p.varianteId && !variante) return responder({ error: `Una opción de «${producto.nombre}» ya no está disponible.` }, 400);
    const precio = Number(producto.precio_oferta ?? producto.precio) || 0;
    lineas.push({
      r: variante?.sku_variante || producto.sku || '',
      d: (variante ? `${producto.nombre} – ${variante.nombre}` : producto.nombre).slice(0, 300),
      c: p.cantidad,
      p: redondear(precio + (Number(variante?.precio_extra) || 0)),
    });
  }

  const carrito = Buffer.from(JSON.stringify({ v: 1, l: lineas })).toString('base64url');
  return responder({ url: `${TAURIX}#carrito=${carrito}` });
};
