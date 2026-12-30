// Datos legales de la empresa y versión de los textos legales. Los usan el Aviso
// Legal, la Privacidad, las Cookies, los Términos de Uso y las Condiciones de
// Compra: se cambian aquí una vez y cambian en todas las páginas.
export const EMPRESA = {
  razonSocial: 'Clever Integration SL',
  marca: 'AVCI Smart Homes',
  nif: 'B05425343',
  direccion: 'Centro Comercial, Av. Petunias, 32, Local 3, 29670 San Pedro de Alcántara, Marbella (Málaga), España',
  email: 'info@avci.es',
  telefonos: '639 701 521 / 648 443 012',
  // Obligatorio (art. 10.1.b LSSI). Ej.: 'Registro Mercantil de Málaga, tomo X, folio X, hoja MA-X'.
  // Mientras esté vacío, la línea no sale en el Aviso Legal.
  registroMercantil: '',
};

// Fecha de la última revisión. Al cambiar los Términos de Uso o la Privacidad hay
// que actualizar las dos: la versión se guarda con cada cuenta nueva como prueba
// de qué textos aceptó (src/pages/api/registro.ts).
export const VERSION_LEGAL = '2026-12-30';
export const FECHA_LEGAL = '30 de diciembre de 2026';
