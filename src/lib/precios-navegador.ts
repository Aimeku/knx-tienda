// Para el navegador: pedir a /api/precios los precios de la cuenta que ha iniciado sesión.
// El catálogo y las fichas llegan sin precios (en caché de Vercel, iguales para todos).

import type { PrecioProducto } from '../pages/api/precios';

export type RespuestaPrecios =
  | { estado: 'anonimo' | 'pendiente' }
  | { estado: 'aprobado'; descuento: string | null; precios: Record<string, PrecioProducto>; variantes?: Record<string, number> };

// La sesión de Supabase se guarda en cookies «sb-<proyecto>-auth-token» que el
// navegador puede leer: sin ellas no hay nadie conectado y no hace falta preguntar.
export const haySesion = () => /(?:^|;\s*)sb-[^=;]+-auth-token/.test(document.cookie);

// Mientras se piden los precios, el texto «Inicia sesión…» se ve como un hueco cargando
// (estilos y primera marca en components/PreciosCargando.astro).
let cargas = 0;
export function empezarCarga(): number {
  if (haySesion()) document.documentElement.dataset.precios = 'cargando';
  return ++cargas;
}
export function terminarCarga(carga: number) {
  // Si entretanto ha empezado otra (al filtrar el catálogo), la quita esa.
  if (carga === cargas) delete document.documentElement.dataset.precios;
}

export async function pedirPrecios(parametros: string): Promise<RespuestaPrecios | null> {
  if (!haySesion()) return { estado: 'anonimo' };
  try {
    const res = await fetch(`/api/precios?${parametros}`, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    return (await res.json()) as RespuestaPrecios;
  } catch {
    return null;
  }
}
