// Freno sencillo para los formularios que mandan emails. La cuenta vive en la
// memoria del servidor: no es exacta entre instancias, pero corta los abusos.
const usos = new Map<string, number[]>();

export function demasiados(clave: string, maximo: number, minutos = 60): boolean {
  const desde = Date.now() - minutos * 60_000;
  const recientes = (usos.get(clave) ?? []).filter((t) => t > desde);
  if (usos.size > 5000) usos.clear();
  if (recientes.length >= maximo) { usos.set(clave, recientes); return true; }
  usos.set(clave, [...recientes, Date.now()]);
  return false;
}

export const EMAIL_VALIDO = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
export const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const fechaHora = () =>
  new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'long', timeStyle: 'medium' }) + ' (hora peninsular)';
