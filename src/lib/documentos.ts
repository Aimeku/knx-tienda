// Documentos de Vimar (fichas técnicas, certificados y planos) servidos desde avci.es.
//
// En Supabase los enlaces apuntan a vimar.com. Al pintar la ficha de producto se
// cambian por una dirección de avci.es (/documentos/vimar/...), y el endpoint
// src/pages/documentos/vimar/[carpeta]/[archivo].ts descarga el archivo de Vimar
// y lo sirve. No se guarda nada en el repositorio ni en Supabase: la CDN de Vercel
// guarda una copia unos días.

const FICHA_VIMAR = /^https:\/\/www\.vimar\.com\/es\/int\/catalog\/product\/download-pdf\/code\/([0-9A-Za-z.\-]+)\?type=\.pdf$/;
const CATALOGO_VIMAR = /^https:\/\/www\.vimar\.com\/irj\/go\/km\/docs\/z_catalogo\/([0-9A-Z]+)\/([^/?#]+)$/;

// Carpeta en avci.es ↔ carpeta en vimar.com. Solo se sirven estas.
export const CARPETAS_VIMAR: Record<string, string> = {
  certificado: 'CERTIFICATE',
  dimensiones: '2DIMAGESIZE',
  'vista-posterior': '2DIMAGEREAR',
  'vista-3d': '3DIMAGE',
};
const CARPETA_AVCI: Record<string, string> = Object.fromEntries(
  Object.entries(CARPETAS_VIMAR).map(([avci, vimar]) => [vimar, avci])
);

export const ARCHIVO_FICHA = /^[0-9A-Za-z.\-]+\.pdf$/;
// Letras, números, _ . - y el «°» de algún certificado; siempre con extensión conocida.
export const ARCHIVO_CATALOGO = /^[\w.\-°]+\.(pdf|png|dxf)$/i;

// URL de vimar.com → URL de avci.es. Cualquier otra URL se devuelve tal cual.
export function urlDocumento(url: string): string {
  const ficha = url.match(FICHA_VIMAR);
  if (ficha) return `/documentos/vimar/ficha/${ficha[1]}.pdf`;

  const catalogo = url.match(CATALOGO_VIMAR);
  if (catalogo) {
    const carpeta = Object.hasOwn(CARPETA_AVCI, catalogo[1]) ? CARPETA_AVCI[catalogo[1]] : undefined;
    let archivo: string;
    try {
      archivo = decodeURIComponent(catalogo[2]);
    } catch {
      return url;
    }
    if (carpeta && ARCHIVO_CATALOGO.test(archivo)) {
      return `/documentos/vimar/${carpeta}/${encodeURIComponent(archivo)}`;
    }
  }
  return url;
}

// URL de avci.es (carpeta + archivo) → URL original en vimar.com, o null si no es válida.
export function urlVimar(carpeta: string, archivo: string): string | null {
  if (carpeta === 'ficha') {
    if (!ARCHIVO_FICHA.test(archivo)) return null;
    const codigo = archivo.slice(0, -'.pdf'.length);
    return `https://www.vimar.com/es/int/catalog/product/download-pdf/code/${codigo}?type=.pdf`;
  }
  const carpetaVimar = Object.hasOwn(CARPETAS_VIMAR, carpeta) ? CARPETAS_VIMAR[carpeta] : undefined;
  if (!carpetaVimar || !ARCHIVO_CATALOGO.test(archivo)) return null;
  return `https://www.vimar.com/irj/go/km/docs/z_catalogo/${carpetaVimar}/${encodeURIComponent(archivo)}`;
}
