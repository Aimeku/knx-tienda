// Motor de cálculo del estimador de presupuestos.
//
// Hace exactamente las mismas cuentas que la hoja «Simulador» de la plantilla
// de Excel (docs/estimador/Plantilla precios estimador AVCI.xlsx): lo que el
// jefe vea en el Excel es lo que verá el cliente en la web. Si se cambia una
// fórmula aquí, hay que cambiarla también en la plantilla (y al revés).
//
// Los precios y cantidades salen de config.json, que se genera desde el Excel
// con: node scripts/estimador/importar-excel.mjs <excel.xlsx>
//
// Solo usa sintaxis de TypeScript que Node puede ejecutar directamente (sin
// enums ni namespaces), para poder comprobarlo desde scripts.

export const ESTANCIAS = [
  'dormitorio', 'dormitorio_principal', 'salon', 'comedor', 'cocina', 'bano', 'aseo', 'pasillo',
  'hall', 'despacho', 'lavadero', 'garaje', 'terraza', 'habitacion_hotel', 'zona_comun',
] as const;
export type Estancia = (typeof ESTANCIAS)[number];

export const INMUEBLES = ['piso', 'casa', 'villa', 'hotel', 'oficina'] as const;
export const OBRAS = ['nueva', 'reforma'] as const;
export const NIVELES = ['basico', 'medio', 'alto'] as const;
export type Inmueble = (typeof INMUEBLES)[number];
export type Obra = (typeof OBRAS)[number];
export type Nivel = (typeof NIVELES)[number];

// Lo que lleva de media cada estancia (hoja «Cantidades»).
export const CANTIDADES = ['luces', 'enchufes', 'usb', 'tv', 'persianas', 'mandos', 'zonaClima', 'presencia', 'red', 'wifi', 'camaras', 'sensores', 'm2'] as const;
export type Cantidad = (typeof CANTIDADES)[number];

export type DatosProyecto = {
  inmueble: Inmueble;
  obra: Obra;
  nivel: Nivel;
  electricidad: boolean; // ¿incluye la instalación eléctrica?
  knx: boolean;
  regulables: number; // parte de las luces regulables (0 a 1), solo con KNX
  persianas: boolean; // ¿persianas motorizadas?
  climaZonas: boolean; // control de clima por zonas
  climaMaquinas: boolean; // incluye las máquinas de aire
  red: boolean; // red y WiFi
  camaras: boolean;
  alarma: boolean;
  movil: boolean; // control desde el móvil
  pantallas: number;
  estancias: Record<Estancia, number>;
  // Solo informativos (no entran en el cálculo).
  plantas: number;
  superficie: number;
};

export type Partida = {
  nombre: string;
  area: string;
  unidad: string;
  ofrecemos: boolean;
  min: number | null;
  max: number | null;
  manoObra: number | null; // parte del precio que es mano de obra (0 a 1)
};

export type ConfigEstimador = {
  generado: string;
  origen: string;
  iva: number;
  importeMinimo: number;
  partidas: Record<string, Partida>;
  estancias: Record<Estancia, { nombre: string } & Record<Cantidad, number>>;
  factores: {
    obra: Record<Obra, number>;
    inmueble: Record<Inmueble, number>;
    nivel: Record<Nivel, number>;
  };
};

export type LineaResultado = {
  codigo: string;
  nombre: string;
  area: string;
  unidad: string;
  cantidad: number;
  min: number;
  max: number;
};

export type Rango = { min: number; max: number };

export type Resultado = {
  cantidades: Record<Cantidad | 'm2Climatizados', number>;
  lineas: LineaResultado[]; // solo las partidas con cantidad > 0
  areas: (Rango & { area: string })[];
  factor: number;
  sinIva: Rango;
  iva: Rango;
  conIva: Rango;
  manoObra: Rango;
  aplicadoMinimo: boolean;
  // Partidas que harían falta pero no tienen precio o no las ofrecemos.
  sinPrecio: string[];
  noOfrecidas: string[];
};

// Igual que REDONDEAR de Excel con decimales negativos (a la centena: -2).
// (El +1e-9 evita que 236,4999999 por decimales del ordenador redondee distinto.)
const redondear = (x: number, decimales = 0) => {
  const paso = 10 ** -decimales; // -2 -> 100
  return Math.sign(x) * Math.round(Math.abs(x) / paso + 1e-9) * paso;
};

export function calcular(d: DatosProyecto, config: ConfigEstimador): Resultado {
  // 3. Cantidades que salen (suma de nº de estancias × lo que lleva cada una).
  const suma = (c: Cantidad) => ESTANCIAS.reduce((t, e) => t + (d.estancias[e] ?? 0) * (config.estancias[e]?.[c] ?? 0), 0);
  const cant = Object.fromEntries(CANTIDADES.map((c) => [c, suma(c)])) as Record<Cantidad, number>;
  const m2Climatizados = ESTANCIAS.reduce(
    (t, e) => t + (d.estancias[e] ?? 0) * (config.estancias[e]?.zonaClima ?? 0) * (config.estancias[e]?.m2 ?? 0),
    0,
  );

  // 4. Cantidad de cada partida (mismas condiciones que el Excel).
  const regulables = redondear(cant.luces * d.regulables);
  const qty: Record<string, number> = {
    'ELE-LUZ': d.electricidad && !d.knx ? cant.luces : 0,
    'ELE-ENCH': d.electricidad ? cant.enchufes : 0,
    'ELE-USB': d.electricidad ? cant.usb : 0,
    'ELE-TV': d.electricidad ? cant.tv : 0,
    'ELE-PERS': d.persianas && !d.knx ? cant.persianas : 0,
    'ELE-CUADRO': d.electricidad ? 1 : 0,
    'ELE-BOLETIN': d.electricidad ? 1 : 0,
    'PER-MOTOR': d.persianas ? cant.persianas : 0,
    'KNX-BASE': d.knx ? 1 : 0,
    'KNX-LUZ': d.knx ? cant.luces - regulables : 0,
    'KNX-REG': d.knx ? regulables : 0,
    'KNX-PERS': d.knx && d.persianas ? cant.persianas : 0,
    'KNX-MANDO': d.knx ? cant.mandos : 0,
    'KNX-PRES': d.knx ? cant.presencia : 0,
    'KNX-CLIMA': d.knx && d.climaZonas ? cant.zonaClima : 0,
    'KNX-PANT': d.knx ? d.pantallas : 0,
    'KNX-APP': d.knx && d.movil ? 1 : 0,
    'KNX-PROG': d.knx ? cant.luces + (d.persianas ? cant.persianas : 0) + (d.climaZonas ? cant.zonaClima : 0) : 0,
    'CLI-ZONA': d.climaZonas ? cant.zonaClima : 0,
    'CLI-MAQ': d.climaMaquinas ? m2Climatizados : 0,
    'RED-PUNTO': d.red ? cant.red : 0,
    'RED-WIFI': d.red ? cant.wifi : 0,
    'RED-RACK': d.red ? 1 : 0,
    'SEG-CAM': d.camaras ? cant.camaras : 0,
    'SEG-GRAB': d.camaras ? 1 : 0,
    'SEG-ALARMA': d.alarma ? 1 : 0,
    'SEG-SENSOR': d.alarma ? cant.sensores : 0,
    'GEN-DESPL': 1,
  };

  const lineas: LineaResultado[] = [];
  const sinPrecio: string[] = [];
  const noOfrecidas: string[] = [];
  let sumaMin = 0, sumaMax = 0, moMin = 0, moMax = 0;
  for (const [codigo, cantidad] of Object.entries(qty)) {
    const p = config.partidas[codigo];
    if (!p || cantidad <= 0) continue;
    // Precio de la partida: 0 si no la ofrecemos o si está vacío (como en el Excel).
    const precioMin = p.ofrecemos && typeof p.min === 'number' ? p.min : 0;
    const precioMax = p.ofrecemos && typeof p.max === 'number' ? p.max : 0;
    const mo = p.ofrecemos && typeof p.manoObra === 'number' ? p.manoObra : 0;
    if (!p.ofrecemos) noOfrecidas.push(p.nombre);
    else if (typeof p.min !== 'number' || typeof p.max !== 'number') sinPrecio.push(p.nombre);
    const min = cantidad * precioMin;
    const max = cantidad * precioMax;
    sumaMin += min; sumaMax += max; moMin += min * mo; moMax += max * mo;
    lineas.push({ codigo, nombre: p.nombre, area: p.area, unidad: p.unidad, cantidad, min, max });
  }

  // 5. Resultado.
  const f = config.factores;
  const factor = (f.obra[d.obra] ?? 1) * (f.inmueble[d.inmueble] ?? 1) * (f.nivel[d.nivel] ?? 1);
  const minimo = config.importeMinimo || 0;
  const sinIva = {
    min: redondear(Math.max(sumaMin * factor, minimo), -2),
    max: redondear(Math.max(sumaMax * factor, minimo), -2),
  };
  const iva = { min: sinIva.min * config.iva, max: sinIva.max * config.iva };

  const porArea = new Map<string, Rango>();
  for (const l of lineas) {
    const a = porArea.get(l.area) ?? { min: 0, max: 0 };
    a.min += l.min * factor; a.max += l.max * factor;
    porArea.set(l.area, a);
  }

  return {
    cantidades: { ...cant, m2Climatizados },
    lineas,
    areas: [...porArea].map(([area, r]) => ({ area, min: redondear(r.min, -2), max: redondear(r.max, -2) })),
    factor,
    sinIva,
    iva,
    conIva: { min: sinIva.min + iva.min, max: sinIva.max + iva.max },
    manoObra: { min: redondear(moMin * factor, -2), max: redondear(moMax * factor, -2) },
    aplicadoMinimo: sumaMin * factor < minimo,
    sinPrecio,
    noOfrecidas,
  };
}

// ── Validación de los datos que llegan del navegador o de la IA ──
const entero = (v: unknown, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
};
const deLista = <T extends string>(v: unknown, lista: readonly T[], porDefecto: T): T =>
  lista.includes(v as T) ? (v as T) : porDefecto;

export function normalizarDatos(entrada: unknown): DatosProyecto {
  const e = (entrada && typeof entrada === 'object' ? entrada : {}) as Record<string, unknown>;
  const est = (e.estancias && typeof e.estancias === 'object' ? e.estancias : {}) as Record<string, unknown>;
  const reg = Number(e.regulables);
  return {
    inmueble: deLista(e.inmueble, INMUEBLES, 'casa'),
    obra: deLista(e.obra, OBRAS, 'nueva'),
    nivel: deLista(e.nivel, NIVELES, 'medio'),
    electricidad: e.electricidad === true,
    knx: e.knx === true,
    regulables: Number.isFinite(reg) ? Math.min(Math.max(reg, 0), 1) : 0.3,
    persianas: e.persianas === true,
    climaZonas: e.climaZonas === true,
    climaMaquinas: e.climaMaquinas === true,
    red: e.red === true,
    camaras: e.camaras === true,
    alarma: e.alarma === true,
    movil: e.movil === true,
    pantallas: entero(e.pantallas, 20),
    estancias: Object.fromEntries(ESTANCIAS.map((k) => [k, entero(est[k], 500)])) as Record<Estancia, number>,
    plantas: entero(e.plantas, 50),
    superficie: entero(e.superficie, 100000),
  };
}

export const totalEstancias = (d: DatosProyecto) => ESTANCIAS.reduce((t, e) => t + d.estancias[e], 0);
