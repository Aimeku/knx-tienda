// Lee la plantilla de precios del estimador (Excel) y genera la configuración
// que usa la web: src/lib/estimador/config.json
//
// Uso:
//   node scripts/estimador/importar-excel.mjs "ruta/al/excel.xlsx"
//
// Avisa de precios vacíos, mínimos mayores que máximos, estancias renombradas
// y partidas nuevas que todavía no entran en el cálculo.

import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';

const entrada = process.argv[2];
if (!entrada) {
  console.error('Uso: node scripts/estimador/importar-excel.mjs <excel.xlsx>');
  process.exit(1);
}
// Segundo argumento opcional: otro fichero de salida (para pruebas).
const SALIDA = process.argv[3] ?? 'src/lib/estimador/config.json';

// Mismo orden que en la plantilla.
const ESTANCIAS = [
  ['dormitorio', 'Dormitorio'], ['dormitorio_principal', 'Dormitorio principal'], ['salon', 'Salón'],
  ['comedor', 'Comedor'], ['cocina', 'Cocina'], ['bano', 'Baño'], ['aseo', 'Aseo'],
  ['pasillo', 'Pasillo / distribuidor'], ['hall', 'Entrada / hall'], ['despacho', 'Despacho'],
  ['lavadero', 'Lavadero'], ['garaje', 'Garaje'], ['terraza', 'Terraza / jardín'],
  ['habitacion_hotel', 'Habitación de hotel'], ['zona_comun', 'Zona común (hotel u oficina)'],
];
const CANTIDADES = ['luces', 'enchufes', 'usb', 'tv', 'persianas', 'mandos', 'zonaClima', 'presencia', 'red', 'wifi', 'camaras', 'sensores', 'm2'];
const FACTORES = {
  'Tipo de obra': ['obra', [['nueva', 'Obra nueva'], ['reforma', 'Reforma']]],
  'Tipo de inmueble': ['inmueble', [['piso', 'Piso / apartamento'], ['casa', 'Casa / chalet'], ['villa', 'Villa'], ['hotel', 'Hotel'], ['oficina', 'Oficina / local']]],
  'Nivel de acabado': ['nivel', [['basico', 'Básico'], ['medio', 'Medio'], ['alto', 'Alto']]],
};
// Partidas que entran en el cálculo (src/lib/estimador/calculo.ts).
const USADAS = new Set([
  'ELE-LUZ', 'ELE-ENCH', 'ELE-USB', 'ELE-TV', 'ELE-PERS', 'ELE-CUADRO', 'ELE-BOLETIN', 'PER-MOTOR',
  'KNX-BASE', 'KNX-LUZ', 'KNX-REG', 'KNX-PERS', 'KNX-MANDO', 'KNX-PRES', 'KNX-CLIMA', 'KNX-PANT', 'KNX-APP', 'KNX-PROG',
  'CLI-ZONA', 'CLI-MAQ', 'RED-PUNTO', 'RED-WIFI', 'RED-RACK', 'SEG-CAM', 'SEG-GRAB', 'SEG-ALARMA', 'SEG-SENSOR', 'GEN-DESPL',
]);

const avisos = [];
const errores = [];

// Valor de una celda: número, texto, resultado de fórmula; "12,5" -> 12.5.
function valor(celda) {
  let v = celda?.value;
  if (v && typeof v === 'object') {
    if ('result' in v) v = v.result;
    else if ('richText' in v) v = v.richText.map((t) => t.text).join('');
    else if ('text' in v) v = v.text;
  }
  return v ?? null;
}
const texto = (c) => String(valor(c) ?? '').trim();
function numero(celda, donde) {
  const v = valor(celda);
  if (v === null || v === '') return null;
  if (typeof v === 'number') return v;
  const n = Number(String(v).replace(/[€\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  if (Number.isFinite(n)) return n;
  errores.push(`${donde}: «${v}» no es un número.`);
  return null;
}
const normal = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(entrada);
const hoja = (n) => wb.getWorksheet(n) ?? (errores.push(`Falta la hoja «${n}».`), null);

// ── Precios ──
const partidas = {};
const wsP = hoja('Precios');
let area = '';
wsP?.eachRow((row, r) => {
  if (r < 5) return;
  const a = texto(row.getCell(1));
  if (!a) return;
  if (!/^[A-Z]{2,5}-[A-Z0-9-]+$/.test(a)) {
    // Fila de apartado (celdas combinadas: exceljs repite el texto en todas).
    if (row.getCell(1).isMerged || !texto(row.getCell(2))) area = a;
    return;
  }
  const donde = `Precios, fila ${r} (${a})`;
  let mo = numero(row.getCell(8), `${donde}, % mano de obra`);
  if (mo !== null && mo > 1 && mo <= 100) mo = mo / 100; // escrito como 40 en vez de 40 %
  if (mo !== null && (mo < 0 || mo > 1)) { errores.push(`${donde}: el % de mano de obra debe estar entre 0 y 100.`); mo = null; }
  const min = numero(row.getCell(6), `${donde}, precio mínimo`);
  const max = numero(row.getCell(7), `${donde}, precio máximo`);
  if (min !== null && min < 0) errores.push(`${donde}: precio mínimo negativo.`);
  if (min !== null && max !== null && min > max) errores.push(`${donde}: el precio mínimo (${min}) es mayor que el máximo (${max}).`);
  const ofrecemos = normal(texto(row.getCell(5))) !== 'no';
  if (ofrecemos && (min === null || max === null)) avisos.push(`${a} (${texto(row.getCell(2))}): falta el precio ${min === null && max === null ? 'mínimo y máximo' : min === null ? 'mínimo' : 'máximo'}.`);
  if (!USADAS.has(a)) avisos.push(`${a} es una partida nueva: todavía no entra en el cálculo (hay que programarla).`);
  partidas[a] = { nombre: texto(row.getCell(2)), area, unidad: texto(row.getCell(4)), ofrecemos, min, max, manoObra: mo };
});
for (const c of USADAS) if (!partidas[c]) errores.push(`Falta la partida ${c} en la hoja «Precios» (no cambies los códigos).`);

// ── Cantidades ──
const estancias = {};
const wsC = hoja('Cantidades');
if (wsC) {
  ESTANCIAS.forEach(([clave, nombreEsperado], i) => {
    const row = wsC.getRow(5 + i);
    const nombre = texto(row.getCell(1));
    if (!nombre) { errores.push(`Cantidades: falta la estancia de la fila ${5 + i} (${nombreEsperado}).`); return; }
    if (normal(nombre) !== normal(nombreEsperado)) avisos.push(`Cantidades, fila ${5 + i}: se esperaba «${nombreEsperado}» y pone «${nombre}» (se usa como ${clave}).`);
    const fila = { nombre };
    CANTIDADES.forEach((c, j) => {
      const n = numero(row.getCell(2 + j), `Cantidades, ${nombre}, columna ${j + 2}`);
      if (n !== null && n < 0) errores.push(`Cantidades, ${nombre}: valor negativo.`);
      fila[c] = n ?? 0;
    });
    estancias[clave] = fila;
  });
}

// ── Ajustes ──
const wsA = hoja('Ajustes');
let iva = 0.21, importeMinimo = 0;
const factores = { obra: {}, inmueble: {}, nivel: {} };
if (wsA) {
  let seccion = null, k = 0;
  wsA.eachRow((row, r) => {
    const a = texto(row.getCell(1));
    if (normal(a) === 'iva') { iva = numero(row.getCell(2), 'Ajustes, IVA') ?? 0.21; if (iva > 1) iva /= 100; return; }
    if (normal(a).startsWith('importe minimo')) { importeMinimo = numero(row.getCell(2), 'Ajustes, importe mínimo') ?? 0; return; }
    if (FACTORES[a]) { seccion = FACTORES[a]; k = 0; return; }
    if (!seccion || !a || r < 5) return;
    const [grupo, claves] = seccion;
    if (k >= claves.length) return;
    const [clave, esperado] = claves[k++];
    if (normal(a) !== normal(esperado)) avisos.push(`Ajustes: se esperaba «${esperado}» y pone «${a}» (se usa como ${clave}).`);
    const n = numero(row.getCell(2), `Ajustes, ${a}`);
    if (n === null || n <= 0) errores.push(`Ajustes, ${a}: el multiplicador debe ser un número mayor que 0.`);
    factores[grupo][clave] = n ?? 1;
  });
  for (const [, [grupo, claves]] of Object.entries(FACTORES)) {
    for (const [clave, nombre] of claves) if (!(clave in factores[grupo])) errores.push(`Ajustes: falta «${nombre}».`);
  }
}

if (errores.length) {
  console.error('\n❌ No se ha generado la configuración. Corrige esto en el Excel:\n');
  errores.forEach((e) => console.error('  -', e));
  process.exit(1);
}

const config = {
  generado: new Date().toISOString().slice(0, 10),
  origen: path.basename(entrada),
  iva,
  importeMinimo,
  partidas,
  estancias,
  factores,
};
fs.writeFileSync(SALIDA, JSON.stringify(config, null, 2) + '\n');

const conPrecio = Object.values(partidas).filter((p) => p.ofrecemos && p.min !== null && p.max !== null).length;
const noOfrecidas = Object.values(partidas).filter((p) => !p.ofrecemos).length;
console.log(`✅ ${SALIDA} generado desde ${path.basename(entrada)}`);
console.log(`   Partidas: ${Object.keys(partidas).length} (${conPrecio} con precio, ${noOfrecidas} no ofrecidas)`);
console.log(`   IVA ${Math.round(iva * 100)} %, importe mínimo ${importeMinimo} €`);
if (avisos.length) {
  console.log(`\n⚠️  Avisos (${avisos.length}):`);
  avisos.forEach((a) => console.log('  -', a));
}
