export const prerender = false;

// Paso final del estimador: recibe los datos del proyecto (revisados por el
// cliente) y sus datos de contacto, calcula la estimación con los precios del
// Excel, la guarda, avisa a AVCI por email, le manda una copia al cliente y
// devuelve el resultado para enseñarlo en pantalla.
// La página existe en español (/configurador) y en inglés (/en/configurador): lo
// que ve el cliente va en su idioma; el email interno a AVCI, siempre en español.

import type { APIRoute } from 'astro';
import { calcular, ESTANCIAS, normalizarDatos, totalEstancias, type ConfigEstimador, type DatosProyecto, type Resultado } from '../../../lib/estimador/calculo';
import configJson from '../../../lib/estimador/config.json';
import { MAX_DESCRIPCION } from '../../../lib/estimador/ia';
import { comprobarLimite, registrarConsulta, resumenIp } from '../../../lib/estimador/limites';
import {
  euros, idiomaDe, nombreArea, NOMBRE_ESTANCIA, NOMBRE_INMUEBLE, NOMBRE_NIVEL, NOMBRE_OBRA, NOMBRE_OPCION, OPCIONES, TEXTOS, type Idioma,
} from '../../../lib/estimador/textos';
import { supabaseAdmin } from '../../../lib/supabase';
import { enviarEmail } from '../../../lib/email';
import { ADMIN_EMAILS } from '../../../lib/admin';
import { escaparHtml as e } from '../../../lib/pedidos';
import { BUCKET_PLANOS, MAX_BYTES_ADJUNTOS, MAX_PLANOS, megas, RUTA_PLANO } from '../../../lib/estimador/planos';

type PlanoRecibido = { ruta: string; nombre: string; bytes: number; enlace: string | null; adjunto: boolean };
const DIAS_ENLACE = 30;

// ArrayBuffer -> base64 (sin Buffer de Node, por trozos para no desbordar la pila).
function aBase64(datos: ArrayBuffer) {
  const bytes = new Uint8Array(datos);
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}

// Descarga los planos que subió el cliente: los que caben van adjuntos al email
// de AVCI; todos llevan además un enlace de descarga que dura DIAS_ENLACE días.
async function prepararPlanos(planos: { ruta: string; nombre: string }[]) {
  const recibidos: PlanoRecibido[] = [];
  const adjuntos: { filename: string; content: string }[] = [];
  let total = 0;
  for (const p of planos) {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET_PLANOS).download(p.ruta);
    if (error || !data) { console.error('[estimador] Plano no encontrado:', p.ruta, error?.message); continue; }
    const buffer = await data.arrayBuffer();
    const { data: firmado } = await supabaseAdmin.storage.from(BUCKET_PLANOS).createSignedUrl(p.ruta, DIAS_ENLACE * 86400, { download: p.nombre });
    const adjunto = total + buffer.byteLength <= MAX_BYTES_ADJUNTOS;
    if (adjunto) { adjuntos.push({ filename: p.nombre, content: aBase64(buffer) }); total += buffer.byteLength; }
    recibidos.push({ ruta: p.ruta, nombre: p.nombre, bytes: buffer.byteLength, enlace: firmado?.signedUrl ?? null, adjunto });
  }
  return { recibidos, adjuntos };
}

const config = configJson as ConfigEstimador;
const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
const MAXIMOS = { nombre: 80, email: 254, telefono: 20, localidad: 120 } as const;

const MENSAJES = {
  es: {
    invalida: 'Petición inválida.',
    espera: 'Espera un momento y vuelve a intentarlo.',
    faltan: 'Rellena tu nombre, email y teléfono.',
    largo: 'Alguno de los campos es demasiado largo.',
    email: 'El correo electrónico no es válido.',
    telefono: 'El teléfono no es válido.',
    privacidad: 'Tienes que aceptar la política de privacidad.',
    estancias: 'Indica al menos una estancia.',
  },
  en: {
    invalida: 'Invalid request.',
    espera: 'Please wait a moment and try again.',
    faltan: 'Please fill in your name, email and phone number.',
    largo: 'One of the fields is too long.',
    email: 'The email address is not valid.',
    telefono: 'The phone number is not valid.',
    privacidad: 'You need to accept the privacy policy.',
    estancias: 'Please add at least one room.',
  },
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: MENSAJES.es.invalida }, 400);
  const idioma = idiomaDe(body.idioma);
  const m = MENSAJES[idioma];

  // Antispam: campo trampa (bots) y tiempo mínimo desde que se abrió la página.
  if (typeof body.web === 'string' && body.web.trim() !== '') return json({ error: m.invalida }, 400);
  const abierto = Number(body.abierto);
  if (Number.isFinite(abierto) && Date.now() - abierto < 5000) return json({ error: m.espera }, 429);

  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const c = (body.contacto && typeof body.contacto === 'object' ? body.contacto : {}) as Record<string, unknown>;
  const contacto = { nombre: texto(c.nombre), email: texto(c.email).toLowerCase(), telefono: texto(c.telefono), localidad: texto(c.localidad) };
  if (!contacto.nombre || !contacto.email || !contacto.telefono) return json({ error: m.faltan }, 400);
  for (const [campo, max] of Object.entries(MAXIMOS)) {
    if (contacto[campo as keyof typeof contacto].length > max) return json({ error: m.largo }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contacto.email)) return json({ error: m.email }, 400);
  if (!/^\+?[\d\s().-]{6,20}$/.test(contacto.telefono)) return json({ error: m.telefono }, 400);
  if (body.privacidad !== true) return json({ error: m.privacidad }, 400);

  const datos = normalizarDatos(body.datos);
  if (totalEstancias(datos) === 0) return json({ error: m.estancias }, 400);
  const descripcion = texto(body.descripcion).slice(0, MAX_DESCRIPCION);
  const usadoIa = body.usadoIa === true && descripcion !== '';
  const supuestos = (Array.isArray(body.supuestos) ? body.supuestos : []).filter((s: unknown): s is string => typeof s === 'string').slice(0, 8).map((s: string) => s.slice(0, 240));
  // Planos ya subidos al almacén (solo rutas con la forma que genera /api/estimador/subir-plano).
  const planosPedidos = (Array.isArray(body.planos) ? body.planos : [])
    .filter((p: unknown): p is { ruta: string; nombre: string } =>
      !!p && typeof (p as { ruta?: unknown }).ruta === 'string' && RUTA_PLANO.test((p as { ruta: string }).ruta) && typeof (p as { nombre?: unknown }).nombre === 'string')
    .slice(0, MAX_PLANOS)
    .map((p: { ruta: string; nombre: string }) => ({ ruta: p.ruta, nombre: p.nombre.replace(/[\r\n\\/]+/g, ' ').trim().slice(0, 120) || 'plano' }));

  const ipHash = await resumenIp(clientAddress ?? 'desconocida');
  const limite = await comprobarLimite(ipHash, 'estimacion', idioma);
  if (limite) return json({ error: limite }, 429);
  await registrarConsulta(ipHash, 'estimacion');

  const r = calcular(datos, config);
  // Solo se enseña una cifra si todas las partidas necesarias tienen precio.
  const mostrar = r.sinPrecio.length === 0 && r.sinIva.max > 0;
  const { recibidos: planos, adjuntos } = await prepararPlanos(planosPedidos);

  const { error: errorGuardar } = await supabaseAdmin.from('estimaciones').insert({
    ...contacto,
    localidad: contacto.localidad || null,
    descripcion: descripcion || null,
    usado_ia: usadoIa,
    datos,
    resultado: { ...r, supuestos, idioma, precios: config.generado, planos: planos.map((p) => ({ ruta: p.ruta, nombre: p.nombre, bytes: p.bytes })) },
    importe_min: r.sinIva.min,
    importe_max: r.sinIva.max,
    mostrada: mostrar,
  });
  if (errorGuardar) console.error('[estimador] No se pudo guardar la estimación:', errorGuardar.message);

  const titulo = `${NOMBRE_INMUEBLE[datos.inmueble]}${contacto.localidad ? ` en ${contacto.localidad}` : ''}`;
  await enviarEmail({
    to: ADMIN_EMAILS,
    subject: `${idioma === 'en' ? '[EN] ' : ''}Nueva estimación: ${contacto.nombre} · ${titulo} · ${mostrar ? `${euros(r.sinIva.min)} – ${euros(r.sinIva.max)}` : 'sin cifra'}`.replace(/[\r\n]+/g, ' ').slice(0, 150),
    html: emailAvci(contacto, datos, r, { descripcion, usadoIa, supuestos, mostrar, guardada: !errorGuardar, idioma, planos }),
    attachments: adjuntos,
  });
  await enviarEmail({
    to: contacto.email,
    subject: idioma === 'en' ? 'Your AVCI Smart Homes estimate' : 'Tu estimación de AVCI Smart Homes',
    html: emailCliente(contacto.nombre, datos, r, mostrar, idioma, planos.length),
  });

  return json({
    ok: true,
    mostrar,
    sinIva: r.sinIva,
    conIva: r.conIva,
    ivaPorcentaje: Math.round(config.iva * 100),
    areas: r.areas.map((a) => ({ ...a, area: nombreArea(a.area, idioma) })),
    aplicadoMinimo: r.aplicadoMinimo,
    noOfrecidas: r.noOfrecidas,
    resumen: resumenProyecto(datos, r, idioma),
    planos: planos.length,
  }, 200);
};

// Lo que se ha tenido en cuenta, en frases cortas (pantalla y email del cliente).
function resumenProyecto(d: DatosProyecto, r: Resultado, idioma: Idioma): string[] {
  const t = TEXTOS[idioma];
  const c = r.cantidades;
  const en = idioma === 'en';
  const lineas = [
    en
      ? `${t.inmueble[d.inmueble]} · ${t.obra[d.obra]} · ${t.nivel[d.nivel].toLowerCase()} finish`
      : `${t.inmueble[d.inmueble]} · ${t.obra[d.obra]} · acabado ${t.nivel[d.nivel].toLowerCase()}`,
    ESTANCIAS.filter((k) => d.estancias[k] > 0).map((k) => `${d.estancias[k]} × ${t.estancia[k].toLowerCase()}`).join(', '),
  ];
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const puntos = (en
    ? [
        c.luces && plural(c.luces, 'light point', 'light points'),
        d.electricidad && c.enchufes && plural(c.enchufes + c.usb, 'socket', 'sockets'),
        d.persianas && c.persianas && plural(c.persianas, 'motorised shutter', 'motorised shutters'),
        d.climaZonas && c.zonaClima && plural(c.zonaClima, 'climate zone', 'climate zones'),
        d.red && c.wifi && plural(c.wifi, 'WiFi access point', 'WiFi access points'),
        d.camaras && c.camaras && plural(c.camaras, 'camera', 'cameras'),
        d.knx && d.pantallas && plural(d.pantallas, 'touch screen', 'touch screens'),
      ]
    : [
        c.luces && `${c.luces} puntos de luz`,
        d.electricidad && c.enchufes && `${c.enchufes + c.usb} enchufes`,
        d.persianas && c.persianas && `${c.persianas} persianas motorizadas`,
        d.climaZonas && c.zonaClima && `${c.zonaClima} zonas de clima`,
        d.red && c.wifi && `${c.wifi} puntos WiFi`,
        d.camaras && c.camaras && `${c.camaras} cámaras`,
        d.knx && d.pantallas && `${d.pantallas} pantalla${d.pantallas > 1 ? 's' : ''} táctil${d.pantallas > 1 ? 'es' : ''}`,
      ]).filter(Boolean);
  if (puntos.length) lineas.push(`${en ? 'Approximately' : 'Aproximadamente'}: ${puntos.join(', ')}`);
  const incluye = OPCIONES.filter((k) => d[k]).map((k) => t.opcion[k]);
  if (incluye.length) lineas.push(`${en ? 'Includes' : 'Incluye'}: ${incluye.join(', ')}`);
  return lineas;
}

const tablaHtml = (filas: (string | number)[][], cabecera?: string[]) => `
  <table cellpadding="6" style="border-collapse:collapse;font-size:14px">
    ${cabecera ? `<tr>${cabecera.map((c) => `<th align="left" style="border-bottom:1px solid #ccc">${c}</th>`).join('')}</tr>` : ''}
    ${filas.map((f) => `<tr>${f.map((c) => `<td style="border-bottom:1px solid #eee">${c}</td>`).join('')}</tr>`).join('')}
  </table>`;

function emailAvci(
  contacto: { nombre: string; email: string; telefono: string; localidad: string },
  d: DatosProyecto,
  r: Resultado,
  extra: { descripcion: string; usadoIa: boolean; supuestos: string[]; mostrar: boolean; guardada: boolean; idioma: Idioma; planos: PlanoRecibido[] },
) {
  return `
    <h2>Nueva estimación desde el Configurador AVCI (avci.es/${extra.idioma === 'en' ? 'en/' : ''}configurador)</h2>
    ${tablaHtml([
      ['Nombre', e(contacto.nombre)],
      ['Email', e(contacto.email)],
      ['Teléfono', e(contacto.telefono)],
      ['Localidad', e(contacto.localidad || '—')],
      ['Idioma', extra.idioma === 'en' ? '<strong>Inglés</strong> (contestar en inglés)' : 'Español'],
    ])}
    <h3>Estimación ${extra.mostrar ? '' : '(NO se le ha enseñado cifra: faltan precios)'}</h3>
    ${tablaHtml([
      ['Sin IVA', `${euros(r.sinIva.min)} – ${euros(r.sinIva.max)}`],
      ['Con IVA', `${euros(r.conIva.min)} – ${euros(r.conIva.max)}`],
      ['Mano de obra aprox. (sin IVA)', `${euros(r.manoObra.min)} – ${euros(r.manoObra.max)}`],
      ['Ajuste aplicado (obra × inmueble × acabado)', r.factor.toFixed(2)],
      ...(r.aplicadoMinimo ? [['Nota', 'Se ha aplicado el importe mínimo de proyecto']] : []),
      ...(r.sinPrecio.length ? [['Partidas sin precio', e(r.sinPrecio.join(', '))]] : []),
      ...(r.noOfrecidas.length ? [['Partidas que no ofrecemos', e(r.noOfrecidas.join(', '))]] : []),
    ])}
    <h3>Proyecto</h3>
    ${tablaHtml([
      ['Inmueble', NOMBRE_INMUEBLE[d.inmueble]],
      ['Obra', NOMBRE_OBRA[d.obra]],
      ['Acabado', NOMBRE_NIVEL[d.nivel]],
      ['Plantas / superficie', `${d.plantas || '—'} / ${d.superficie ? `${d.superficie} m²` : '—'}`],
      ['Estancias', ESTANCIAS.filter((k) => d.estancias[k] > 0).map((k) => `${d.estancias[k]} × ${NOMBRE_ESTANCIA[k]}`).join('<br>')],
      ['Incluye', OPCIONES.filter((k) => d[k]).map((k) => NOMBRE_OPCION[k]).join('<br>') || '—'],
      ['Pantallas táctiles', d.knx ? d.pantallas : '—'],
      ['Luces regulables', d.knx ? `${Math.round(d.regulables * 100)} %` : '—'],
    ])}
    ${extra.planos.length ? `<h3>Planos del cliente (${extra.planos.length})</h3>
      <ul>${extra.planos.map((p) => `<li>${e(p.nombre)} (${megas(p.bytes)})${p.adjunto ? ' — adjunto en este email' : ''}${p.enlace ? ` — <a href="${e(p.enlace)}">descargar</a>` : ''}</li>`).join('')}</ul>
      <p style="color:#888;font-size:12px">Los enlaces de descarga duran ${DIAS_ENLACE} días. Los planos quedan guardados en Supabase &gt; Storage &gt; ${BUCKET_PLANOS}.</p>` : ''}
    ${extra.descripcion ? `<h3>Lo que escribió el cliente</h3><p style="white-space:pre-wrap">${e(extra.descripcion)}</p>` : ''}
    ${extra.supuestos.length ? `<h3>Lo que supuso la IA</h3><ul>${extra.supuestos.map((s) => `<li>${e(s)}</li>`).join('')}</ul>` : ''}
    <h3>Desglose (interno)</h3>
    ${tablaHtml(
      r.lineas.map((l) => [e(l.nombre), `${l.cantidad} ${e(l.unidad)}`, euros(l.min), euros(l.max)]),
      ['Partida', 'Cantidad', 'Mín. (sin ajuste)', 'Máx. (sin ajuste)'],
    )}
    <p style="color:#888;font-size:12px">Precios del Excel del ${e(config.generado)}. ${extra.usadoIa ? 'El cliente usó el análisis con IA.' : 'El cliente rellenó el formulario directamente.'}${extra.guardada ? '' : ' ⚠️ No se pudo guardar en la base de datos: este email es la única copia.'}</p>
  `;
}

function emailCliente(nombre: string, d: DatosProyecto, r: Resultado, mostrar: boolean, idioma: Idioma, nPlanos: number) {
  const resumen = resumenProyecto(d, r, idioma);
  const lista = `<ul>${resumen.map((l) => `<li>${e(l)}</li>`).join('')}</ul>`;
  const planos = nPlanos
    ? `<p>${idioma === 'en' ? `We have also received your plans (${nPlanos}).` : `También hemos recibido tus planos (${nPlanos}).`}</p>`
    : '';
  if (idioma === 'en') {
    return `
    <p>Hello ${e(nombre)},</p>
    <p>Thank you for telling us about your project. ${mostrar ? 'This is the approximate estimate we have calculated:' : 'We are reviewing it and will send you the estimate shortly.'}</p>
    ${mostrar ? `<p style="font-size:20px"><strong>Between ${euros(r.sinIva.min, 'en')} and ${euros(r.sinIva.max, 'en')} + VAT</strong><br><span style="color:#666;font-size:14px">(${euros(r.conIva.min, 'en')} – ${euros(r.conIva.max, 'en')} including VAT)</span></p>` : ''}
    <p><strong>What we have taken into account:</strong></p>
    ${lista}
    ${planos}
    <p style="color:#666;font-size:13px">This is an approximate estimate based on your description, not a fixed quote. The final price depends on the site visit and the finishes you choose.</p>
    <p>We will get in touch with you to go over the details. If you prefer, you can reply to this email.</p>
    <p>Kind regards,<br>AVCI Smart Homes</p>
  `;
  }
  return `
    <p>Hola ${e(nombre)},</p>
    <p>Gracias por contarnos tu proyecto. ${mostrar ? 'Esta es la estimación orientativa que hemos calculado:' : 'Lo estamos revisando y te enviaremos la estimación en breve.'}</p>
    ${mostrar ? `<p style="font-size:20px"><strong>Entre ${euros(r.sinIva.min)} y ${euros(r.sinIva.max)} + IVA</strong><br><span style="color:#666;font-size:14px">(${euros(r.conIva.min)} – ${euros(r.conIva.max)} con IVA)</span></p>` : ''}
    <p><strong>Lo que hemos tenido en cuenta:</strong></p>
    ${lista}
    ${planos}
    <p style="color:#666;font-size:13px">Es una estimación orientativa calculada a partir de tu descripción, no un presupuesto cerrado. El precio final depende de la visita técnica y de las calidades que elijas.</p>
    <p>Nos pondremos en contacto contigo para concretar los detalles. Si lo prefieres, puedes escribirnos respondiendo a este email.</p>
    <p>Un saludo,<br>AVCI Smart Homes</p>
  `;
}
