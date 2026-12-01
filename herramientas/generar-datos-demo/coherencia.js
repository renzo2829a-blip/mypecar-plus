// Verifica que los datos de ejemplo sean coherentes ENTRE módulos, leyendo lo que cada módulo muestra/calcula de verdad.
const { abrir } = require('./abrir.js'); const { construir, r2 } = require('./dataset.js');
const ANCLA = process.argv[2] || '2026-12';
const D = construir();
const ARCH = { '01': '108 01 Registro de Ventas Mypecar Plus.html', '02': '108 02 Registro de Compras Mypecar Plus.html', '03': '108 03 Libro de Caja y Bancos Mypecar Plus.html', '04': '108 04 Libro Diario Mypecar Plus.html', '05': '108 05 Personal Mypecar Plus.html', '06': '108 06 Activos Fijos Mypecar Plus.html', '07': '108 07 Reportes Mypecar Plus.html', '09': '108 09 Inventario Mypecar Plus.html' };
async function abrirDemo(id) {
  const { browser, ctx, page, errs } = await abrir(ARCH[id], { espera: 3000, id: 'coh' + id });
  await page.evaluate(() => localStorage.setItem('mypecar_empresa_activa', JSON.stringify('33333333-3333-4333-8333-333333333333')));
  await page.reload(); await page.waitForTimeout(3000);
  await page.evaluate(() => localStorage.setItem('mpdemo_' + MypecarSync.empresas.activaId(), 'on'));
  await page.reload(); await page.waitForTimeout(10500);
  return { browser, page, errs };
}
const R = {}; const ok = (n, a, b, tol = 0.011) => { const bien = typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= tol : String(a) === String(b); console.log((bien ? 'OK   ' : 'FALLA ') + n + '  ->  ' + a + (bien ? '' : '  (esperado ' + b + ')')); };
(async () => {
  const k2 = 2; const V = D.salesPorMes[k2], C = D.purchasesPorMes[k2];
  const baseV = r2(V.reduce((s, x) => s + x.baseGravada, 0)), totV = r2(V.reduce((s, x) => s + x.total, 0)), igvV = r2(V.reduce((s, x) => s + x.igv, 0));
  const totC = r2(C.reduce((s, x) => s + x.total, 0)), igvC = r2(C.reduce((s, x) => s + x.igv, 0));
  const pendV = r2(D.salesPorMes.reduce((t, L, k) => t + L.filter(v => v._credito && k === 2).reduce((s, v) => s + v.total, 0), 0));
  const pendC = r2(C.filter(c => c.cuentas.some(x => x.sujetoInventario)).reduce((s, c) => s + c.total, 0));
  // 01
  { const { browser, page } = await abrirDemo('01'); R['01'] = await page.evaluate(() => ({ total: sales.reduce((s, v) => s + (v.tipoDoc === '07' ? -1 : 1) * v.total, 0), igv: sales.reduce((s, v) => s + v.igv, 0), n: sales.length, kpi: document.getElementById('kpi-total-ventas').innerText, pend: document.getElementById('kpi-num-pendientes').innerText, stockMovs: stockMovimientos.length })); await browser.close(); }
  ok('01 total ventas del mes', R['01'].total, totV); ok('01 IGV débito del mes', R['01'].igv, igvV); console.log('   01 KPI:', R['01'].kpi, '|', R['01'].pend);
  // 02
  { const { browser, page } = await abrirDemo('02'); R['02'] = await page.evaluate(() => ({ total: purchases.reduce((s, v) => s + v.total, 0), igv: purchases.reduce((s, v) => s + v.igv, 0), kpi: document.getElementById('kpi-total-compras').innerText, stockMovs: stockMovimientos.length })); await browser.close(); }
  ok('02 total compras del mes', R['02'].total, totC); ok('02 IGV crédito del mes', R['02'].igv, igvC);
  // 03
  { const { browser, page } = await abrirDemo('03'); R['03'] = await page.evaluate(() => { const ing = movimientos.filter(m => m.tipo === 'Ingreso').reduce((s, m) => s + m.lineas.filter(l => l.cuenta === '1041').reduce((a, l) => a + l.debe, 0), 0); return { n: movimientos.length, ing, kpiIng: document.getElementById('kpi-ingresos') ? document.getElementById('kpi-ingresos').innerText : null, txt: (document.body.innerText.match(/TOTAL INGRESOS[\s\S]{0,30}/) || [''])[0].replace(/\s+/g, ' ') }; }); await browser.close(); }
  console.log('   03 movimientos del mes:', R['03'].n, '|', R['03'].txt);
  // 04
  { const { browser, page } = await abrirDemo('04'); R['04'] = await page.evaluate(() => { const per = config.periodoActivo; const acum = getMovimientosPorCuentaAcumulado(per); const saldo = (c, ac) => { const x = acum[c]; return x ? x.debe - x.haber : 0; }; const mes = getMovimientosPorCuenta(); const er = calcularEstadoResultados(mes); const ea = calcularEstadoResultados(acum); const es = estadoSituacionAl(per, ea.utilidad);
      const s = {}; ['101', '1041', '1052', '121', '201', '421', '411', '4031', '4032', '40111', '40112', '336', '335', '333', '391', '501'].forEach(c => s[c] = Math.round(saldo(c) * 100) / 100);
      return { per, saldos: s, er: { ventas: er.ventasNetas, costo: er.costoVentas, util: er.utilidad }, erAcum: { util: ea.utilidad }, existDic: existenciasPorPeriodo[per] && existenciasPorPeriodo[per].saldoFinal, nAsientos: asientos.length, balance: es ? { activo: es.totalActivo, pasivoPat: es.totalPasivoPatrimonio ?? es.totalPasivo + es.totalPatrimonio } : null, keys: Object.keys(es || {}).slice(0, 12) }; }); await browser.close(); }
  console.log('   04 saldos acumulados:', JSON.stringify(R['04'].saldos)); console.log('   04 ER mes:', JSON.stringify(R['04'].er), 'balance:', JSON.stringify(R['04'].balance), R['04'].keys.join(','));
  ok('04 ventas netas del mes = base de 01', R['04'].er.ventas, baseV);
  const cogs = D.PRODUCTOS.reduce((s, p) => s + p.mov.v[k2] * p.costo, 0); ok('04 costo de ventas = unidades vendidas × costo (01+02+09)', R['04'].er.costo, r2(cogs));
  // 09
  { const { browser, page } = await abrirDemo('09'); R['09'] = await page.evaluate(() => { const st = calcularStockActual('PROMEDIO'); const fin = ''; return { valor: Math.round(st.reduce((s, g) => s + g.valor, 0) * 100) / 100, cant: st.map(g => g.productoCodigo + ':' + g.cantidad).join(' '), alertas: document.getElementById('kpi-alertas') ? document.getElementById('kpi-alertas').innerText : null, fin }; }); await browser.close(); }
  ok('09 valor del inventario = existencias del 04 (cierre)', R['09'].valor, R['04'].existDic); ok('04 cuenta 201 (Mercaderías) = inventario de 09', R['04'].saldos['201'], R['09'].valor); console.log('   09 stock:', R['09'].cant, '| alertas mín:', R['09'].alertas);
  ok('04 por cobrar 121 = ventas a crédito pendientes de 01', R['04'].saldos['121'], pendV); ok('04 por pagar 421 = compras de mercadería pendientes de 02', -R['04'].saldos['421'], pendC);
  ['101', '1041', '1052'].forEach(c => ok('04 saldo de ' + c + ' no es negativo', R['04'].saldos[c] >= 0 ? 'si' : 'NO (' + R['04'].saldos[c] + ')', 'si'));
  // 05
  { const { browser, page } = await abrirDemo('05'); R['05'] = await page.evaluate(() => { const per = config.periodoActivo; const t = trabajadoresDelPeriodo(per); let neto = 0, costo = 0; t.forEach(x => { const c = calcularLineaPlanilla(x, planillaMes.find(p => p.trabajadorId === x.id) || {}, per); neto += c.netoPagar; costo += c.costoEmpleador; }); return { n: t.length, neto: Math.round(neto * 100) / 100, kpi: (document.getElementById('kpi-trabajadores') || {}).innerText }; }); await browser.close(); }
  ok('05 trabajadores del mes', R['05'].n, 2); ok('05 neto de planilla = pago de planilla en 03/04 (411)', R['05'].neto, 2212.41);
  ok('04 EsSalud+ONP por pagar (4031+4032) = cargas de planilla del mes', -(R['04'].saldos['4031'] + R['04'].saldos['4032']), r2(228.87 + 330.59));
  // 06
  { const { browser, page } = await abrirDemo('06'); R['06'] = await page.evaluate(() => { const per = config.periodoActivo; let acum = 0, mes = 0, neto = 0; activos.forEach(a => { const d = calcularDepreciacionMes(a, per); acum += d.depreAcumulada; mes += d.depreDelMes; neto += d.valorNeto; }); return { n: activos.length, acum: Math.round(acum * 100) / 100, mes: Math.round(mes * 100) / 100, neto: Math.round(neto * 100) / 100 }; }); await browser.close(); }
  ok('06 depreciación acumulada = 391 del libro diario (04)', R['06'].acum, -R['04'].saldos['391']); ok('04 activos (333+335+336) = costo de 06', R['04'].saldos['333'] + R['04'].saldos['335'] + R['04'].saldos['336'], 6000);
  // 07
  { const { browser, page } = await abrirDemo('07'); R['07'] = await page.evaluate(async () => { const r = {}; try { switchTab('cxc'); await new Promise(x => setTimeout(x, 1500)); r.cxc = (document.getElementById('tab-cxc').innerText.match(/TOTAL POR COBRAR[\s\S]{0,40}/) || [''])[0].replace(/\s+/g, ' '); } catch (e) { r.cxc = 'err ' + e.message; } try { switchTab('cxp'); await new Promise(x => setTimeout(x, 1500)); r.cxp = (document.getElementById('tab-cxp').innerText.match(/TOTAL POR PAGAR[\s\S]{0,40}/) || [''])[0].replace(/\s+/g, ' '); } catch (e) { r.cxp = 'err ' + e.message; } try { switchTab('impuestos'); await new Promise(x => setTimeout(x, 1500)); r.imp = document.getElementById('tab-impuestos').innerText.replace(/\s+/g, ' ').slice(0, 300); } catch (e) { r.imp = 'err ' + e.message; } return r; }); await browser.close(); }
  console.log('   07 CxC:', R['07'].cxc, '| CxP:', R['07'].cxp); console.log('   07 impuestos:', R['07'].imp);
  console.log('   esperado: por cobrar', pendV, '| por pagar', pendC, '| IGV ventas', igvV, 'compras', igvC);
})();
