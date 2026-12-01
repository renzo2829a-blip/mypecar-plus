// Congela las etapas en un archivo de datos con fechas relativas (tokens @k|DD, @k|fin, @k) y etiquetas de mes (__Lk__).
const fs = require('fs'); const { PER, r2 } = require('./dataset.js');
const c = n => JSON.parse(fs.readFileSync('etapas/' + n + '.json', 'utf8'));
const e01 = c('01'), e02 = c('02'), e03 = c('03'), e04 = c('04'), e05 = c('05'), e06 = c('06'), e09 = c('09');
const LAB = ['OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
function tok(v) {
  if (Array.isArray(v)) return v.map(tok);
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[/^\d{4}-\d{2}$/.test(k) ? tok(k) : k] = tok(v[k]); return o; }
  if (typeof v === 'string') {
    let m = /^(\d{4}-\d{2})-(\d{2})$/.exec(v); if (m) { const k = PER.indexOf(m[1]); if (k >= 0) return '@' + k + '|' + (Number(m[2]) > 28 ? 'fin' : m[2]); }
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return '@now';
    const k = PER.indexOf(v); if (k >= 0) return '@' + k;
    return v.replace(/2026 - (OCTUBRE|NOVIEMBRE|DICIEMBRE)/g, (_, n) => '__L' + LAB.indexOf(n) + '__').replace(/(Octubre|Noviembre|Diciembre) 2026/g, (_, n) => '__L' + ['Octubre', 'Noviembre', 'Diciembre'].indexOf(n) + '__');
  }
  return v;
}
// compras: marcar pagadas (servicios y activos el mismo mes; mercadería de los meses 0 y 1 se paga el mes siguiente; la del mes 2 sigue pendiente)
const purchases = e02.purchases;
const D = {
  productos: e01.productos, clientes: e01.clientes, proveedores: e02.proveedores,
  sales: e01.sales, purchases,
  movimientos: e03.movimientos.map(m => ({ ...m })),
  stockMovs: e09.movs,
  trabajadores: e05.trabajadores.map(t => ({ ...t, fechaIngreso: '@-8|01' })), contratos: e05.contratos.map(t => ({ ...t, fechaInicio: '@-8|01', fechaFin: t.fechaFin ? '@16|28' : null })), activos: e06.activos,
  asientos: e04.asientos.map(a => a.lista),
  existencias: e04.exist, corte09: e09.corte.map(x => ({ valor: x.valor })),
};
const T = tok(D); T.version = '2026-12-01'; const out = JSON.stringify(T);
fs.writeFileSync(require('path').join(__dirname, '../../mypecar-demo-datos.js'), '/* Datos de ejemplo COHERENTES (generados ejecutando el código real de cada módulo; ver herramientas/generar-datos-demo/). No editar a mano. */\nwindow.__MPDEMO_DATOS = ' + out + ';\n');
console.log('bytes', out.length, 'ventas', D.sales.map(x => x.length), 'compras', purchases.map(x => x.length), 'asientos', D.asientos.map(x => x.length), 'stock', D.stockMovs.length);
