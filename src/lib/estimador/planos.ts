// Planos que el cliente puede adjuntar en el Configurador AVCI. Reglas comunes
// a la página (navegador) y al servidor. Los archivos van a un almacén privado
// de Supabase Storage (sql/013_planos_estimador.sql) y el servidor los adjunta
// al email que llega a AVCI.

export const BUCKET_PLANOS = 'planos-estimador';
export const MAX_PLANOS = 5;
export const MAX_MB_PLANO = 15;
export const MAX_BYTES_PLANO = MAX_MB_PLANO * 1024 * 1024;
// Lo que cabe adjuntar en un email (Resend admite hasta 40 MB en total; dejamos margen).
// Si los planos pasan de aquí, el email lleva enlaces de descarga en vez de adjuntos.
export const MAX_BYTES_ADJUNTOS = 25 * 1024 * 1024;

export const TIPOS_PLANO: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};
export const ACEPTA_PLANOS = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif';

// Algunos navegadores no dicen el tipo de las fotos HEIC del iPhone: se deduce de la extensión.
const POR_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
};
export function tipoPlano(nombre: string, tipo: string): string | null {
  if (TIPOS_PLANO[tipo]) return tipo;
  const ext = nombre.split('.').pop()?.toLowerCase() ?? '';
  return POR_EXTENSION[ext] ?? null;
}

// Nombre de archivo seguro para guardarlo (sin rutas ni caracteres raros).
export function nombreSeguro(nombre: string): string {
  const limpio = nombre
    .normalize('NFD').replace(/\p{M}+/gu, '') // quita tildes (á -> a)
    .replace(/[^\w.\-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  return (limpio || 'plano').slice(-80);
}

// Ruta que genera el servidor: AAAA-MM/<uuid>/<nombre>. Solo se aceptan rutas con esta forma.
export const RUTA_PLANO = /^\d{4}-\d{2}\/[0-9a-f-]{36}\/[\w.\-]{1,80}$/;

export const megas = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`;
