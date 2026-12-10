// Nombres que ve el cliente (página, emails), en español e inglés. Sin precios:
// se puede usar también en el navegador.
import type { Estancia, Inmueble, Nivel, Obra } from './calculo';

export type Idioma = 'es' | 'en';
export const idiomaDe = (v: unknown): Idioma => (v === 'en' ? 'en' : 'es');

export type Opcion = 'electricidad' | 'knx' | 'persianas' | 'climaZonas' | 'climaMaquinas' | 'red' | 'camaras' | 'alarma' | 'movil';

export const TEXTOS: Record<Idioma, {
  inmueble: Record<Inmueble, string>;
  obra: Record<Obra, string>;
  nivel: Record<Nivel, string>;
  estancia: Record<Estancia, string>;
  opcion: Record<Opcion, string>;
  area: Record<string, string>;
}> = {
  es: {
    inmueble: { piso: 'Piso / apartamento', casa: 'Casa / chalet', villa: 'Villa', hotel: 'Hotel', oficina: 'Oficina / local' },
    obra: { nueva: 'Obra nueva', reforma: 'Reforma' },
    nivel: { basico: 'Básico', medio: 'Medio', alto: 'Alto' },
    estancia: {
      dormitorio: 'Dormitorios', dormitorio_principal: 'Dormitorio principal', salon: 'Salón', comedor: 'Comedor',
      cocina: 'Cocina', bano: 'Baños', aseo: 'Aseos', pasillo: 'Pasillos / distribuidores', hall: 'Entrada / hall',
      despacho: 'Despachos', lavadero: 'Lavadero', garaje: 'Garaje', terraza: 'Terraza / jardín',
      habitacion_hotel: 'Habitaciones de hotel', zona_comun: 'Zonas comunes',
    },
    // Qué se incluye (casillas del formulario), en el orden en que se muestran.
    opcion: {
      electricidad: 'Instalación eléctrica',
      knx: 'Domótica KNX',
      persianas: 'Persianas o estores motorizados',
      climaZonas: 'Control de climatización por zonas',
      climaMaquinas: 'Equipos de aire acondicionado',
      red: 'Red y WiFi',
      camaras: 'Cámaras',
      alarma: 'Alarma',
      movil: 'Control desde el móvil',
    },
    area: {},
  },
  en: {
    inmueble: { piso: 'Flat / apartment', casa: 'House', villa: 'Villa', hotel: 'Hotel', oficina: 'Office / commercial unit' },
    obra: { nueva: 'New build', reforma: 'Renovation' },
    nivel: { basico: 'Basic', medio: 'Standard', alto: 'Premium' },
    estancia: {
      dormitorio: 'Bedrooms', dormitorio_principal: 'Master bedroom', salon: 'Living room', comedor: 'Dining room',
      cocina: 'Kitchen', bano: 'Bathrooms', aseo: 'Toilets', pasillo: 'Hallways / landings', hall: 'Entrance hall',
      despacho: 'Studies / offices', lavadero: 'Utility room', garaje: 'Garage', terraza: 'Terrace / garden',
      habitacion_hotel: 'Hotel rooms', zona_comun: 'Common areas',
    },
    opcion: {
      electricidad: 'Electrical installation',
      knx: 'KNX home automation',
      persianas: 'Motorised shutters or blinds',
      climaZonas: 'Zoned climate control',
      climaMaquinas: 'Air conditioning units',
      red: 'Network and WiFi',
      camaras: 'Cameras',
      alarma: 'Alarm',
      movil: 'Control from your phone',
    },
    // Los apartados vienen del Excel en español.
    area: {
      'Electricidad': 'Electrical', 'Persianas': 'Shutters and blinds', 'Domótica KNX': 'KNX home automation',
      'Climatización': 'Climate', 'Redes y seguridad': 'Network and security', 'General': 'General',
    },
  },
};

export const nombreArea = (area: string, idioma: Idioma) => TEXTOS[idioma].area[area] ?? area;

// Nombres en español (emails internos).
export const NOMBRE_INMUEBLE = TEXTOS.es.inmueble;
export const NOMBRE_OBRA = TEXTOS.es.obra;
export const NOMBRE_NIVEL = TEXTOS.es.nivel;
export const NOMBRE_ESTANCIA = TEXTOS.es.estancia;
export const NOMBRE_OPCION = TEXTOS.es.opcion;
export const OPCIONES = Object.keys(TEXTOS.es.opcion) as Opcion[];

// Separador de miles siempre (es-ES no lo pone en números de 4 cifras: «3200» frente a «13.200»).
// En inglés: «€12,500».
export const euros = (n: number, idioma: Idioma = 'es') => {
  const s = String(Math.round(n));
  return idioma === 'en' ? `€${s.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}` : `${s.replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
};
