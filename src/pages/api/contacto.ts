export const prerender = false;

// Formulario de contacto y newsletter (español e inglés): llegan por email a
// info@avci.es. Solo se responde "ok" si el email ha salido de verdad.
import type { APIRoute } from 'astro';
import { enviarEmail } from '../../lib/email';
import { escaparHtml as e } from '../../lib/pedidos';
import { EMPRESA } from '../../lib/empresa';
import { demasiados, EMAIL_VALIDO, fechaHora, json, texto } from '../../lib/antispam';

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: 'invalida' }, 400);
  if (texto(b.web, 100)) return json({ ok: true }); // campo trampa: es un bot

  const email = texto(b.email, 254).toLowerCase();
  if (!EMAIL_VALIDO.test(email) || b.privacidad !== true) return json({ error: 'datos' }, 400);
  const newsletter = b.tipo === 'newsletter';
  const nombre = texto(b.nombre, 80);
  const telefono = texto(b.telefono, 30);
  if (!newsletter && (!nombre || !telefono)) return json({ error: 'datos' }, 400);
  if (demasiados(`contacto|${clientAddress}`, 8)) return json({ error: 'limite' }, 429);

  const campos: [string, string][] = newsletter
    ? [['Email', email]]
    : [
        ['Nombre', nombre],
        ['Teléfono', telefono],
        ['Email', email],
        ['Tecnología', texto(b.tecnologia, 100)],
        ['Objetivo de control', texto(b.objetivo, 300)],
        ['Tipo de proyecto', texto(b.tipoProyecto, 100)],
        ['Ubicación', texto(b.ubicacion, 200)],
        ['Mensaje', texto(b.mensaje, 4000)],
      ];
  const enviado = await enviarEmail({
    to: EMPRESA.email,
    replyTo: email,
    subject: newsletter ? 'Nueva suscripción a la newsletter' : `Nuevo mensaje de contacto: ${nombre.replace(/[\r\n]+/g, ' ')}`,
    html: `<p>${newsletter ? 'Quiere recibir la newsletter' : 'Ha llegado un mensaje desde el formulario de contacto'} de avci.es:</p>
      <ul>${campos.filter(([, v]) => v).map(([k, v]) => `<li><strong>${k}:</strong> ${e(v).replace(/\n/g, '<br>')}</li>`).join('')}</ul>
      <p>Enviado el ${fechaHora()}. ${newsletter ? 'Marcó la casilla de la política de privacidad.' : 'Puedes contestar directamente a este email.'}</p>`,
  });
  return enviado ? json({ ok: true }) : json({ error: 'envio' }, 502);
};
