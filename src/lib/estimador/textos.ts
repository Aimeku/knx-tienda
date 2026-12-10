// Nombres que ve el cliente (página, emails). Sin precios: se puede usar
// también en el navegador.
import type { Estancia, Inmueble, Nivel, Obra } from './calculo';

export const NOMBRE_INMUEBLE: Record<Inmueble, string> = {
  piso: 'Piso / apartamento', casa: 'Casa / chalet', villa: 'Villa', hotel: 'Hotel', oficina: 'Oficina / local',
};
export const NOMBRE_OBRA: Record<Obra, string> = { nueva: 'Obra nueva', reforma: 'Reforma' };
export const NOMBRE_NIVEL: Record<Nivel, string> = { basico: 'Básico', medio: 'Medio', alto: 'Alto' };
export const NOMBRE_ESTANCIA: Record<Estancia, string> = {
  dormitorio: 'Dormitorios', dormitorio_principal: 'Dormitorio principal', salon: 'Salón', comedor: 'Comedor',
  cocina: 'Cocina', bano: 'Baños', aseo: 'Aseos', pasillo: 'Pasillos / distribuidores', hall: 'Entrada / hall',
  despacho: 'Despachos', lavadero: 'Lavadero', garaje: 'Garaje', terraza: 'Terraza / jardín',
  habitacion_hotel: 'Habitaciones de hotel', zona_comun: 'Zonas comunes',
};
// Qué se incluye (casillas del formulario), en el orden en que se muestran.
export const NOMBRE_OPCION = {
  electricidad: 'Instalación eléctrica',
  knx: 'Domótica KNX',
  persianas: 'Persianas o estores motorizados',
  climaZonas: 'Control de climatización por zonas',
  climaMaquinas: 'Equipos de aire acondicionado',
  red: 'Red y WiFi',
  camaras: 'Cámaras',
  alarma: 'Alarma',
  movil: 'Control desde el móvil',
} as const;

// Separador de miles siempre (es-ES no lo pone en números de 4 cifras: «3200» frente a «13.200»).
export const euros = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
