export const prerender = false;

// Paso 1 del estimador: la IA lee la descripción del cliente y devuelve los
// datos del formulario ya rellenos. No guarda nada del cliente ni da precios.

import type { APIRoute } from 'astro';
import { ErrorIA, interpretarDescripcion, MAX_DESCRIPCION } from '../../../lib/estimador/ia';
import { comprobarLimite, registrarConsulta, resumenIp } from '../../../lib/estimador/limites';

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'Petición inválida.' }, 400);
  // Antispam: campo trampa invisible relleno = bot.
  if (typeof body.web === 'string' && body.web.trim() !== '') return json({ error: 'Petición inválida.' }, 400);

  const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
  if (descripcion.length < 15) return json({ error: 'Cuéntanos un poco más sobre tu proyecto.' }, 400);
  if (descripcion.length > MAX_DESCRIPCION) return json({ error: `La descripción no puede pasar de ${MAX_DESCRIPCION} caracteres.` }, 400);

  const ipHash = await resumenIp(clientAddress ?? 'desconocida');
  const limite = await comprobarLimite(ipHash, 'ia');
  if (limite) return json({ error: limite, usarFormulario: true }, 429);
  await registrarConsulta(ipHash, 'ia');

  try {
    const r = await interpretarDescripcion(descripcion);
    return json({ ok: true, ...r }, 200);
  } catch (err) {
    if (err instanceof ErrorIA) {
      const mensaje = err.motivo === 'rechazo'
        ? 'No hemos podido analizar ese texto. Rellena el formulario y te calculamos la estimación igualmente.'
        : 'El análisis automático no está disponible ahora mismo. Rellena el formulario y te calculamos la estimación igualmente.';
      return json({ error: mensaje, usarFormulario: true }, 503);
    }
    console.error('[estimador] Error inesperado:', err);
    return json({ error: 'Ha ocurrido un error. Rellena el formulario y te calculamos la estimación igualmente.', usarFormulario: true }, 500);
  }
};
