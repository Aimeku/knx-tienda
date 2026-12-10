// Límites de uso del estimador, para que nadie dispare el gasto de la IA ni
// llene la base de datos. Se apuntan en la tabla estimador_consultas
// (sql/012_estimador.sql). La IP no se guarda tal cual: solo un resumen
// (hash) que no permite saber cuál era.

import { supabaseAdmin } from '../supabase';
import type { Idioma } from './textos';

const MENSAJES = {
  es: {
    muchas: 'Has hecho muchas consultas seguidas.',
    global: 'Ahora mismo hay muchas consultas.',
    formulario: 'Rellena el formulario y te calculamos la estimación igualmente.',
    luego: 'Inténtalo más tarde.',
    noDisponible: 'El análisis automático no está disponible ahora mismo.',
  },
  en: {
    muchas: 'You have made a lot of requests in a short time.',
    global: 'We are receiving a lot of requests right now.',
    formulario: 'Fill in the form and we will still calculate your estimate.',
    luego: 'Please try again later.',
    noDisponible: 'The automatic analysis is not available right now.',
  },
};

export type TipoConsulta = 'ia' | 'estimacion' | 'plano';

// Cambia aquí los límites si hace falta.
export const LIMITES: Record<TipoConsulta, { porHora: number; porDia: number; globalDia: number }> = {
  ia: { porHora: 5, porDia: 15, globalDia: 100 }, // 100 análisis al día en total ≈ unos pocos euros como mucho
  estimacion: { porHora: 5, porDia: 10, globalDia: 500 },
  plano: { porHora: 15, porDia: 30, globalDia: 300 }, // cada archivo subido cuenta uno
};

export async function resumenIp(ip: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`avci-estimador|${ip}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

// Devuelve un mensaje si se ha pasado del límite; null si puede seguir.
// Si la tabla no existe todavía o falla la consulta, para la IA se bloquea
// (mejor no gastar sin control) y para las estimaciones se deja pasar.
export async function comprobarLimite(ipHash: string, tipo: TipoConsulta, idioma: Idioma = 'es'): Promise<string | null> {
  const l = LIMITES[tipo];
  const m = MENSAJES[idioma];
  const despues = tipo === 'ia' ? m.formulario : m.luego;
  const hace = (horas: number) => new Date(Date.now() - horas * 3600_000).toISOString();
  const contar = async (desde: string, soloIp: boolean) => {
    let q = supabaseAdmin.from('estimador_consultas').select('id', { count: 'exact', head: true }).eq('tipo', tipo).gte('created_at', desde);
    if (soloIp) q = q.eq('ip_hash', ipHash);
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
  };
  try {
    const [hora, dia, global] = await Promise.all([contar(hace(1), true), contar(hace(24), true), contar(hace(24), false)]);
    if (hora >= l.porHora || dia >= l.porDia) return `${m.muchas} ${despues}`;
    if (global >= l.globalDia) return `${m.global} ${despues}`;
    return null;
  } catch (err) {
    console.error('[estimador] No se pudo comprobar el límite:', err);
    if (tipo === 'ia') return `${m.noDisponible} ${m.formulario}`;
    // Sin registro de uso no se dejan subir planos (para que nadie llene el almacén).
    if (tipo === 'plano') return m.luego;
    return null;
  }
}

export async function registrarConsulta(ipHash: string, tipo: TipoConsulta) {
  const { error } = await supabaseAdmin.from('estimador_consultas').insert({ ip_hash: ipHash, tipo });
  if (error) console.error('[estimador] No se pudo registrar la consulta:', error.message);
}
