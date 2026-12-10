export const prerender = false;

// Paso 1 del estimador: la IA lee la descripción del cliente y devuelve los
// datos del formulario ya rellenos. No guarda nada del cliente ni da precios.

import type { APIRoute } from 'astro';
import { ErrorIA, interpretarDescripcion, MAX_DESCRIPCION } from '../../../lib/estimador/ia';
import { comprobarLimite, registrarConsulta, resumenIp } from '../../../lib/estimador/limites';
import { idiomaDe } from '../../../lib/estimador/textos';

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

const MENSAJES = {
  es: {
    invalida: 'Petición inválida.',
    corta: 'Cuéntanos un poco más sobre tu proyecto.',
    larga: `La descripción no puede pasar de ${MAX_DESCRIPCION} caracteres.`,
    rechazo: 'No hemos podido analizar ese texto. Rellena el formulario y te calculamos la estimación igualmente.',
    noDisponible: 'El análisis automático no está disponible ahora mismo. Rellena el formulario y te calculamos la estimación igualmente.',
    error: 'Ha ocurrido un error. Rellena el formulario y te calculamos la estimación igualmente.',
  },
  en: {
    invalida: 'Invalid request.',
    corta: 'Tell us a bit more about your project.',
    larga: `The description cannot be longer than ${MAX_DESCRIPCION} characters.`,
    rechazo: 'We could not analyse that text. Fill in the form and we will still calculate your estimate.',
    noDisponible: 'The automatic analysis is not available right now. Fill in the form and we will still calculate your estimate.',
    error: 'Something went wrong. Fill in the form and we will still calculate your estimate.',
  },
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: MENSAJES.es.invalida }, 400);
  const idioma = idiomaDe(body.idioma);
  const m = MENSAJES[idioma];
  // Antispam: campo trampa invisible relleno = bot.
  if (typeof body.web === 'string' && body.web.trim() !== '') return json({ error: m.invalida }, 400);

  const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
  if (descripcion.length < 15) return json({ error: m.corta }, 400);
  if (descripcion.length > MAX_DESCRIPCION) return json({ error: m.larga }, 400);

  const ipHash = await resumenIp(clientAddress ?? 'desconocida');
  const limite = await comprobarLimite(ipHash, 'ia', idioma);
  if (limite) return json({ error: limite, usarFormulario: true }, 429);
  await registrarConsulta(ipHash, 'ia');

  try {
    const r = await interpretarDescripcion(descripcion, idioma);
    return json({ ok: true, ...r }, 200);
  } catch (err) {
    if (err instanceof ErrorIA) {
      return json({ error: err.motivo === 'rechazo' ? m.rechazo : m.noDisponible, usarFormulario: true }, 503);
    }
    console.error('[estimador] Error inesperado:', err);
    return json({ error: m.error, usarFormulario: true }, 500);
  }
};
