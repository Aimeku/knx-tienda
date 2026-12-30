export const prerender = false;

// Desistimiento en línea (art. 106 bis de la Ley de Consumidores): avisa a AVCI y
// manda al cliente un acuse de recibo con el contenido, la fecha y la hora.
import type { APIRoute } from 'astro';
import { supabaseAdmin } from '../../lib/supabase';
import { enviarEmail } from '../../lib/email';
import { escaparHtml as e, referenciaPedido } from '../../lib/pedidos';
import { EMPRESA } from '../../lib/empresa';
import { demasiados, EMAIL_VALIDO, fechaHora, json, texto } from '../../lib/antispam';

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== 'object') return json({ error: 'Petición no válida.' }, 400);
  if (texto(b.web, 100)) return json({ error: 'Petición no válida.' }, 400);

  const nombre = texto(b.nombre, 100).replace(/\s+/g, ' ');
  const email = texto(b.email, 254).toLowerCase();
  const digitos = texto(b.pedido, 30).match(/^(?:AVCI-?)?0*(\d{1,9})$/i)?.[1];
  const productos = texto(b.productos, 500);
  if (!nombre) return json({ error: 'Escribe tu nombre.' }, 400);
  if (!digitos) return json({ error: 'El número de pedido no es válido. Es como AVCI-00012 y está en el correo del pedido.' }, 400);
  if (!EMAIL_VALIDO.test(email)) return json({ error: 'El correo electrónico no es válido.' }, 400);
  if (demasiados(`desistimiento|${clientAddress}`, 6)) {
    return json({ error: `Has enviado varias solicitudes seguidas. Escríbenos a ${EMPRESA.email}.` }, 429);
  }

  const ref = referenciaPedido(digitos);
  const cuando = fechaHora();
  // Solo para ayudar a AVCI a revisarlo: que no coincida no impide desistir.
  const { data: pedido, error } = await supabaseAdmin
    .from('pedidos').select('cliente_email, created_at').eq('numero', Number(digitos)).maybeSingle();
  const coincide = pedido?.cliente_email?.toLowerCase() === email;
  const comprobacion = error
    ? 'No se ha podido comprobar el pedido en la base de datos. Revísalo a mano.'
    : coincide
      ? `El pedido existe y el correo coincide. Pedido hecho el ${new Date(pedido!.created_at).toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid' })}.`
      : 'ATENCIÓN: no hay ningún pedido con ese número y ese correo. Confírmalo con el cliente.';

  const lista = (conProductos: boolean) => `<ul>
      <li><strong>Pedido:</strong> ${ref}</li>
      <li><strong>Nombre:</strong> ${e(nombre)}</li>
      <li><strong>Correo:</strong> ${e(email)}</li>
      <li><strong>Productos:</strong> ${productos ? (conProductos ? e(productos).replace(/\n/g, '<br>') : 'los que has indicado en el formulario') : 'todo el pedido'}</li>
      <li><strong>Fecha y hora de presentación:</strong> ${cuando}</li>
    </ul>`;

  const avisado = await enviarEmail({
    to: EMPRESA.email,
    replyTo: email,
    subject: `Desistimiento del pedido ${ref}`,
    html: `<p>Un cliente ha desistido de su compra desde avci.es:</p>${lista(true)}
      <p>${comprobacion}</p>
      <p>Plazo legal para devolver el dinero: 14 días naturales desde hoy (se puede esperar a recibir los productos o la prueba del envío).</p>`,
  });
  if (!avisado) {
    return json({ error: `No hemos podido registrar tu desistimiento. Envíalo por correo a ${EMPRESA.email} para que quede constancia.` }, 502);
  }

  // El texto libre solo se repite si el correo es el del pedido: así nadie puede
  // usar el formulario para mandar mensajes suyos a otras personas.
  const acuse = await enviarEmail({
    to: email,
    subject: `Hemos recibido tu desistimiento del pedido ${ref}`,
    html: `<p>Hemos recibido tu declaración de desistimiento:</p>${lista(coincide)}
      <p>«Comunico que desisto de mi contrato de venta de los productos indicados.»</p>
      <p>Envíanos los productos en un máximo de 14 días naturales a: ${EMPRESA.razonSocial}, ${EMPRESA.direccion}. El coste de la devolución corre de tu cuenta.</p>
      <p>Te devolveremos el dinero en un máximo de 14 días naturales desde hoy, aunque podemos esperar a recibir los productos o la prueba de que los has enviado.</p>
      <p>Si no has sido tú, contesta a este correo.</p><p>${EMPRESA.marca}</p>`,
  });
  return json({ ok: true, referencia: ref, cuando, acuse });
};
