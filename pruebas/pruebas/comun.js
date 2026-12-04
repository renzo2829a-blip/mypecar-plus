'use strict';
const MODULOS = [
  ['01', '108 01 Registro de Ventas Mypecar Plus.html'],
  ['02', '108 02 Registro de Compras Mypecar Plus.html'],
  ['03', '108 03 Libro de Caja y Bancos Mypecar Plus.html'],
  ['04', '108 04 Libro Diario Mypecar Plus.html'],
  ['05', '108 05 Personal Mypecar Plus.html'],
  ['06', '108 06 Activos Fijos Mypecar Plus.html'],
  ['07', '108 07 Reportes Mypecar Plus.html'],
  ['08', '108 08 Auditoria Mypecar Plus.html'],
  ['09', '108 09 Inventario Mypecar Plus.html'],
  ['10', '108 10 Produccion Mypecar Plus.html']
];
function afirmar(condicion, mensaje) { if (!condicion) throw new Error(mensaje); }
function sinErrores(errores, donde) {
  // Errores de JavaScript no capturados = algo se rompió en la página.
  afirmar(errores.length === 0, `Errores de JavaScript en ${donde}:\n` + errores.slice(0, 5).join('\n'));
}
module.exports = { MODULOS, afirmar, sinErrores };
