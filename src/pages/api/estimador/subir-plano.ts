export const prerender = false;

// Configurador AVCI: da permiso para subir UN plano al almacén privado de
// planos (Supabase Storage). El navegador sube el archivo directamente a
// Supabase con ese permiso (así no pasa por Vercel, que no admite archivos
// grandes). El permiso caduca solo y sirve únicamente para esa ruta.

import type { APIRoute } from 'astro';
import { supabaseAdmin } from '../../../lib/supabase';
import { comprobarLimite, registrarConsulta, resumenIp } from '../../../lib/estimador/limites';
import { BUCKET_PLANOS, MAX_BYTES_PLANO, MAX_MB_PLANO, nombreSeguro, tipoPlano } from '../../../lib/estimador/planos';
import { idiomaDe } from '../../../lib/estimador/textos';

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

const MENSAJES = {
  es: {
    invalida: 'Petición inválida.',
    tipo: 'Solo se pueden subir planos en PDF o imagen (JPG, PNG, WEBP, HEIC).',
    grande: `Cada plano puede ocupar como mucho ${MAX_MB_PLANO} MB.`,
    error: 'No se ha podido preparar la subida del plano. Inténtalo de nuevo.',
  },
  en: {
    invalida: 'Invalid request.',
    tipo: 'Plans can only be uploaded as PDF or image files (JPG, PNG, WEBP, HEIC).',
    grande: `Each plan can be up to ${MAX_MB_PLANO} MB.`,
    error: 'We could not prepare the upload. Please try again.',
  },
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: MENSAJES.es.invalida }, 400);
  const idioma = idiomaDe(body.idioma);
  const m = MENSAJES[idioma];
  if (typeof body.web === 'string' && body.web.trim() !== '') return json({ error: m.invalida }, 400);

  const nombre = typeof body.nombre === 'string' ? body.nombre.trim().slice(0, 200) : '';
  const tamano = Number(body.tamano);
  const tipo = tipoPlano(nombre, typeof body.tipo === 'string' ? body.tipo : '');
  if (!nombre || !tipo) return json({ error: m.tipo }, 400);
  if (!Number.isFinite(tamano) || tamano <= 0) return json({ error: m.invalida }, 400);
  if (tamano > MAX_BYTES_PLANO) return json({ error: m.grande }, 400);

  const ipHash = await resumenIp(clientAddress ?? 'desconocida');
  const limite = await comprobarLimite(ipHash, 'plano', idioma);
  if (limite) return json({ error: limite }, 429);
  await registrarConsulta(ipHash, 'plano');

  const hoy = new Date().toISOString().slice(0, 7); // AAAA-MM
  const ruta = `${hoy}/${crypto.randomUUID()}/${nombreSeguro(nombre)}`;
  const { data, error } = await supabaseAdmin.storage.from(BUCKET_PLANOS).createSignedUploadUrl(ruta);
  if (error || !data) {
    console.error('[estimador] No se pudo crear la subida del plano:', error?.message);
    return json({ error: m.error }, 503);
  }
  return json({ ok: true, ruta: data.path, token: data.token, tipo }, 200);
};
