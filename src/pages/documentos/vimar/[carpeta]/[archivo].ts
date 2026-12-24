// Sirve desde avci.es un documento de Vimar (ficha técnica, certificado o plano):
// lo pide a vimar.com y lo devuelve tal cual, para que el cliente no salga de la web.
// Solo acepta las rutas que reconoce src/lib/documentos.ts (no es un proxy abierto).
// Si Vimar no responde bien, redirige al documento original para que nunca falte.
import type { APIRoute } from 'astro';
import { urlVimar } from '../../../../lib/documentos';

export const prerender = false;

const TIPOS: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  dxf: 'application/dxf',
};

export const GET: APIRoute = async ({ params }) => {
  const carpeta = params.carpeta ?? '';
  const archivo = params.archivo ?? '';
  const origen = urlVimar(carpeta, archivo);
  if (!origen) {
    return new Response('Documento no encontrado', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const extension = archivo.split('.').pop()!.toLowerCase();
  const tipo = TIPOS[extension];
  // Plan de emergencia: el documento original en vimar.com (sin guardar en caché).
  const alOriginal = () => new Response(null, { status: 302, headers: { Location: origen, 'Cache-Control': 'no-store' } });

  let respuesta: Response;
  try {
    respuesta = await fetch(origen, { signal: AbortSignal.timeout(20000), redirect: 'follow' });
  } catch {
    return alOriginal();
  }
  // Comprobamos que de verdad llega el archivo (y no, por ejemplo, una página de error o de control antibots).
  const tipoRecibido = (respuesta.headers.get('content-type') ?? '').toLowerCase();
  const esArchivo = extension === 'dxf' ? !tipoRecibido.includes('text/html') : tipoRecibido.includes(tipo);
  // Para un código que no existe, Vimar devuelve un «PDF» vacío de unos pocos bytes: no lo guardamos en caché.
  const muyPequeno = Number(respuesta.headers.get('content-length') ?? Infinity) < 1024;
  if (!respuesta.ok || !respuesta.body || !esArchivo || muyPequeno) {
    respuesta.body?.cancel().catch(() => {});
    return alOriginal();
  }

  // Nombre al guardarlo: «Vimar-19389.pdf» para las fichas; el original para el resto.
  // filename lleva solo caracteres seguros; el nombre exacto (p. ej. con «°») va en filename*.
  const nombre = carpeta === 'ficha' ? `Vimar-${archivo}` : archivo;
  const cabeceras = new Headers({
    'Content-Type': tipo,
    // Los PDF y las imágenes se abren en el navegador; los DXF (planos CAD) se descargan.
    'Content-Disposition': `${extension === 'dxf' ? 'attachment' : 'inline'}; filename="${nombre.replace(/[^\w.\-]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
    // Navegador: 1 día. CDN de Vercel: 7 días (y otro día más mientras se renueva).
    'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
  });
  // Tamaño solo si Vimar lo manda sin comprimir (si viene comprimido, fetch ya lo descomprime y no cuadraría).
  const longitud = respuesta.headers.get('content-length');
  if (longitud && !respuesta.headers.get('content-encoding')) cabeceras.set('Content-Length', longitud);

  // Se reenvía en streaming (sin cargarlo entero en memoria ni chocar con el límite de tamaño de Vercel).
  return new Response(respuesta.body, { status: 200, headers: cabeceras });
};

