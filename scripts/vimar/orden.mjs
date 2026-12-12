// Orden en el que salen los productos de Vimar Linea en el catálogo
// (columna productos.orden; menor = antes).
//
// - Por categoría: mecanismos, placas, teclas, tapas ciegas, accesorios.
// - Placas: primero las horizontales y luego las verticales. Dentro de cada
//   orientación, primero los acabados tecno blanco, cáñamo y negro (de menor a
//   mayor tamaño) y después el resto de acabados.
// - Mecanismos y teclas: cada referencia con sus colores seguidos,
//   blanco -> cáñamo -> negro.

const ORDEN_CATEGORIA = {
  // Los mecanismos de Linea comparten tramo: el orden entre ellos lo dan los
  // bloques de BLOQUES_MECANISMOS.
  'vimar-linea-mecanismos': 1,
  'vimar-linea-enchufes': 1,
  'vimar-linea-usb': 1,
  'vimar-linea-tomas-tv': 1,
  'vimar-linea-otros': 1,
  'vimar-linea-placas': 2,
  'vimar-linea-teclas': 3,
  'vimar-linea-tapas-ciegas': 4,
  'vimar-linea-accesorios': 5,
  'vimar-knx-linea': 6,
  'vimar-knx-arke-termostatos': 6.4, // termostato KNX Arké (delante de los mandos)
  'vimar-knx-arke': 6.5, // mandos KNX para Arké y Eikon
  'vimar-knx-arke-teclas': 6.6, // teclas KNX Arké (detrás de los mandos)
  'vimar-knx-eikon': 7,
  'vimar-knx-eikon-vintage': 8,
  'vimar-knx-eikon-flat-tondo': 9,
  'vimar-knx-dispositivos': 10,
  'vimar-knx-din': 11,
  'vimar-knx-software': 12,
  'vimar-iot-linea': 13,
  'vimar-iot-eikon': 14,
  'vimar-iot-modulos': 15,
  'vimar-iot-termostatos': 16,
  // Arké (después de todo lo anterior; dentro de Estándar va detrás de Linea).
  'vimar-arke-mecanismos': 17,
  'vimar-arke-enchufes': 17,
  'vimar-arke-usb': 17,
  'vimar-arke-tomas-tv': 17,
  'vimar-arke-otros': 17,
  'vimar-arke-placas': 18,
  'vimar-arke-teclas': 19,
  'vimar-arke-tapas-ciegas': 20,
  'vimar-arke-accesorios': 21,
};

// Arké: color = sufijo final. Sin sufijo es gris; .0 es el mecanismo sin tecla.
// Orden: mecanismo, blanco, gris, Metal.
const esArke = (codigo) => /^19\d{3}/.test(codigo) && !esTeclaKnxArke(codigo);
// Botones de Arké para los mandos KNX (By-me Plus 19751 y 19752): blanco (.B),
// gris (sin sufijo) y Metal (.M); aquí ".0" son botones fijos, no el mecanismo.
// El termostato KNX Arké 02972 lleva los mismos colores (.B, gris, .M).
const esTeclaKnxArke = (codigo) => /^(1975\d|02972)/.test(codigo);
const colorArke = (codigo) => ({ 0: 0, B: 1, M: 3 })[codigo.match(/\.(0|B|M)$/)?.[1]] ?? 2;
// Placas Arké: tamaño (2M, 4M, 6M, 8M) y después acabado en el orden de Vimar.
const PLACAS_ARKE = { 19642: 1, 19643: 2, 19644: 3, 19669: 4 };

// Placas: familia -> [orientación (0 horizontal, 1 vertical), tamaño]
const FAMILIAS_PLACA = {
  30642: [0, 1], // 2M
  30643: [0, 2], // 4M (2+2)
  30644: [0, 3], // 6M (2+2+2)
  30669: [0, 4], // 8M (2+2+2+2)
  30645: [1, 2], // 4M (2+2) vertical
  30646: [1, 3], // 6M (2+2+2) vertical
};

// Acabado de placa (sufijo del código) en el orden de Vimar.
const ACABADOS_PLACA = ['00', '01', '02', '20', '21', '22', '40', '41', '42', '60', '61', '62', '70.01', '71', '72'];
const TECNO = new Set(['00', '01', '02']); // tecno blanco, cáñamo, negro

// Color de mecanismos y teclas: última letra del código.
const COLORES = { B: 0, C: 1, G: 2 };

export function ordenProducto(codigo, slugCategoria, posicion) {
  const base = (ORDEN_CATEGORIA[slugCategoria] ?? 9) * 100000;

  if (slugCategoria === 'vimar-arke-placas') {
    const [familia] = codigo.split('.');
    return base + (PLACAS_ARKE[familia] ?? 9) * 1000 + posicion;
  }
  if (esTeclaKnxArke(codigo)) return base + posicion * 4 + ({ B: 1, M: 3 }[codigo.match(/\.(B|M)$/)?.[1]] ?? 2);
  if (esArke(codigo)) return base + bloqueMecanismo(codigo, slugCategoria) * 10000 + posicion * 4 + colorArke(codigo);

  if (slugCategoria === 'vimar-linea-placas') {
    const [familia, ...resto] = codigo.split('.');
    const acabado = resto.join('.');
    const [orientacion, tamano] = FAMILIAS_PLACA[familia] ?? [2, 9];
    const tecno = TECNO.has(acabado) ? 0 : 1;
    const indiceAcabado = ACABADOS_PLACA.indexOf(acabado);
    return base + orientacion * 10000 + tecno * 5000 + tamano * 100 + (indiceAcabado < 0 ? 99 : indiceAcabado);
  }

  // Resto: por referencia (posicion = puesto de la familia ordenada por
  // código dentro de su categoría): primero la referencia sin color (el
  // mecanismo sin tecla) y después blanco, cáñamo y negro.
  const color = COLORES[codigo.slice(-1)];
  return base + bloqueMecanismo(codigo, slugCategoria) * 10000 + posicion * 4 + (color === undefined ? 0 : color + 1);
}

// Mecanismos de Linea (todas sus subcategorías): primero interruptores,
// cruzamientos, conmutadores y pulsadores (normales, 2M, cableado rápido y
// axiales), luego enchufes y USB, el resto de interruptores y pulsadores, las
// tomas de TV/teléfono/HDMI (con el adaptador TV-RD-SAT al final) y por último
// reguladores, timbres y otros (con la lámpara LED extraíble, la luz de
// emergencia y el mando de 4 pulsadores al final).
const MECANISMOS_LINEA = new Set(['vimar-linea-mecanismos', 'vimar-linea-enchufes', 'vimar-linea-usb', 'vimar-linea-tomas-tv', 'vimar-linea-otros']);
const BLOQUES_MECANISMOS = [
  [/^30000/, 1], // interruptor 1P 10AX
  [/^30012/, 2], // interruptor cruzado
  [/^30004/, 3], // conmutador
  [/^(30008|30010)/, 4], // pulsador e inversor
];
const BLOQUES_CATEGORIA = { 'vimar-linea-mecanismos': 7, 'vimar-linea-enchufes': 5, 'vimar-linea-usb': 6, 'vimar-linea-tomas-tv': 8, 'vimar-linea-otros': 9 };
const MECANISMOS_ARKE = new Set(['vimar-arke-mecanismos', 'vimar-arke-enchufes', 'vimar-arke-usb', 'vimar-arke-tomas-tv', 'vimar-arke-otros']);
const BLOQUES_ARKE = [
  [/^1900[012]/, 1], // interruptor 1P
  [/^(19009|19013)/, 2], // interruptor cruzado
  [/^1900[456]/, 3], // conmutador
  [/^(19008|19010)/, 4], // pulsador
];
const BLOQUES_CATEGORIA_ARKE = { 'vimar-arke-mecanismos': 7, 'vimar-arke-enchufes': 5, 'vimar-arke-usb': 6, 'vimar-arke-tomas-tv': 8, 'vimar-arke-otros': 9 };
function bloqueMecanismo(codigo, slugCategoria) {
  if (MECANISMOS_ARKE.has(slugCategoria)) {
    if (/^19319/.test(codigo)) return 8.5; // adaptador toma TV-RD-SAT
    if (/^(19397|19398)$/.test(codigo)) return 9.5; // linterna y luz de emergencia
    if (slugCategoria === 'vimar-arke-mecanismos') return BLOQUES_ARKE.find(([re]) => re.test(codigo))?.[1] ?? 7;
    return BLOQUES_CATEGORIA_ARKE[slugCategoria];
  }
  if (!MECANISMOS_LINEA.has(slugCategoria)) return 0;
  if (/^30319/.test(codigo)) return 8.5; // adaptador toma TV-RD-SAT
  if (/^(3039[78]|30406)$/.test(codigo)) return 9.5; // lámpara LED, luz de emergencia y mando 4 pulsadores
  if (slugCategoria === 'vimar-linea-mecanismos') return BLOQUES_MECANISMOS.find(([re]) => re.test(codigo))?.[1] ?? 7;
  return BLOQUES_CATEGORIA[slugCategoria];
}

// Familia de un mecanismo/tecla: el código sin la letra de color final.
// "30000.B" y "30000" son la misma familia ("30000").
// Teclas Flat neutras iluminables (22751.01, 22751.03…): juntas, justo
// detrás de las Flat sin símbolo (22751.0.xx).
// Placas electrónicas Táctil (21662.xx): detrás del mando 21840 y antes de
// las etiquetas (21846, 21847).
export const familiaDe = (codigo) =>
  esTeclaKnxArke(codigo) ? codigo.replace(/\.(B|M)$/, '')
  : esArke(codigo) ? codigo.replace(/\.(0|B|M)$/, '')
  : /^22751\.\d\d$/.test(codigo) ? '22751.0~'
  : /^21662\./.test(codigo) ? '21845~'
  : /[BCG]$/.test(codigo) && codigo.includes('.') ? codigo.slice(0, -1).replace(/\.$/, '') : codigo;
