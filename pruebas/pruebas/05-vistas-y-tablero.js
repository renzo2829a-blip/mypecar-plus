'use strict';
// Vistas por perfil y tablero de inicio (H-01). La vista solo ordena lo que se ve: nunca borra
// ni bloquea, y quien no eligió vista sigue viendo todo como antes.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const { EMPRESA_A } = require('../supabase-falso');
const REPORTES = '108 07 Reportes Mypecar Plus.html';
const VENTAS = '108 01 Registro de Ventas Mypecar Plus.html';

function periodoLima() {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Lima' }));
  return { per: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), anterior: (d.getMonth() === 0 ? (d.getFullYear() - 1) + '-12' : d.getFullYear() + '-' + String(d.getMonth()).padStart(2, '0')) };
}
function sembrarFotos(sb) {
  const { per, anterior } = periodoLima();
  const foto = (app, valor) => sb.db.app_config.push({ empresa_id: EMPRESA_A, app, clave: 'snap_reportes', valor, actualizado_en: new Date().toISOString() });
  foto('ventas', { tipo: 'ventas', periodsData: {
    [per]: { sales: [
      { tipoDoc: '03', total: 118, igv: 18, estadoCobro: 'Cobrado' },
      { tipoDoc: '01', total: 236, igv: 36, estadoCobro: 'Pendiente', fechaEmision: per + '-01', fechaVencimiento: '2099-12-31' },
      { tipoDoc: '07', total: 11.8, igv: 1.8, estadoCobro: 'Cobrado' },
      { tipoDoc: '03', total: 999, igv: 0, esDemo: true }
    ] },
    [anterior]: { sales: [{ tipoDoc: '01', total: 100, igv: 0, estadoCobro: 'Pendiente', fechaEmision: anterior + '-01', fechaVencimiento: anterior + '-02' }] }
  } });
  foto('compras', { tipo: 'compras', periodsData: { [per]: { purchases: [
    { tipoDoc: '01', total: 59, igv: 9, estadoPago: 'Pendiente', fechaEmision: per + '-01', fechaVencimiento: '2000-01-01' }
  ] } } });
  foto('caja', { tipo: 'cajabancos', periodsData: { [per]: { movimientos: [
    { lineas: [{ cuenta: '101', debe: 500, haber: 0 }, { cuenta: '121', debe: 0, haber: 500 }] },
    { lineas: [{ cuenta: '63', debe: 120, haber: 0 }, { cuenta: '1041', debe: 0, haber: 120 }] }
  ] } } });
}

module.exports = [
  {
    nombre: 'Tablero de inicio: muestra las seis cifras del mes calculadas de lo registrado',
    async correr({ navegador, base }) {
      const { ctx, sb, errores } = await nuevoContexto(navegador, base);
      try {
        sembrarFotos(sb);
        const page = await ctx.newPage();
        await page.goto(base + '/modulos.html');
        await page.waitForSelector('#mps-tablero a.cifra', { timeout: 20000 });
        const t = (await page.textContent('#mps-tablero')).replace(/\s+/g, ' ');
        // Ventas del mes: 118 + 236 − 11.80 (nota de crédito) = 342.20; los datos de ejemplo no cuentan.
        afirmar(t.includes('S/ 342.20'), 'Ventas del mes incorrectas: ' + t);
        afirmar(t.includes('S/ 59.00'), 'Compras del mes incorrectas: ' + t);
        // IGV: (18 + 36 − 1.80) − 9 = 43.20 por pagar.
        afirmar(/S\/ 43\.20\s*por pagar/.test(t), 'IGV estimado incorrecto: ' + t);
        // Caja: entró 500, salió 120.
        afirmar(t.includes('S/ 380.00') && t.includes('entró S/ 500.00') && t.includes('salió S/ 120.00'), 'Caja y bancos incorrecto: ' + t);
        // Por cobrar: 236 (del mes) + 100 (mes anterior, vencido).
        afirmar(t.includes('S/ 336.00') && t.includes('S/ 100.00 vencido'), 'Por cobrar incorrecto: ' + t);
        afirmar(t.includes('S/ 59.00 vencido'), 'Por pagar vencido incorrecto: ' + t);
        afirmar(/ALFA PRUEBA/.test(t), 'El tablero no muestra el nombre de la empresa');
        sinErrores(errores, 'la pantalla de módulos');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Vistas: sin elegir vista se ve todo; al elegir Dueño, módulos y pestañas se ordenan y «Ver todo» las devuelve',
    limite: 120,
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        // 1) Sin vista elegida: 07 Reportes completo, sin pestañas ocultas.
        const rep = await ctx.newPage();
        await abrirModulo(rep, base, REPORTES, { empresaEsperada: 'ALFA PRUEBA' });
        await rep.waitForTimeout(2500);
        const ocultasAntes = await rep.$$eval('[data-mps-oculta]', els => els.length);
        afirmar(ocultasAntes === 0, `Sin vista elegida no debería ocultarse nada (se ocultaron ${ocultasAntes})`);

        // 2) Pantalla de módulos: pregunta la vista y se elige Dueño.
        const mod = await ctx.newPage();
        await mod.goto(base + '/modulos.html');
        await mod.waitForSelector('#mps-vista-selector [data-vista="duenio"]', { timeout: 15000 });
        afirmar(/Cómo vas a usar MYPECAR/.test(await mod.textContent('#mps-vista-selector')), 'No se pregunta la vista la primera vez');
        await mod.click('#mps-vista-selector [data-vista="duenio"]');
        const principales = await mod.$$eval('nav.grid > a.mod', els => els.length);
        const mas = await mod.$$eval('#mps-mas-modulos a.mod', els => els.length);
        afirmar(principales === 4 && mas === 6, `Dueño debería ver 4 módulos y 6 en «Más módulos» (ve ${principales} y ${mas})`);
        afirmar(/Tu vista: Dueño/.test(await mod.textContent('#mps-vista-selector')), 'No se confirma la vista elegida');

        // 3) 07 Reportes con vista Dueño: pocas pestañas, se abre una visible y «Ver todo» muestra el resto.
        await abrirModulo(rep, base, REPORTES, { empresaEsperada: 'ALFA PRUEBA' });
        await rep.waitForSelector('#mps-vertodo', { timeout: 15000 });
        const visibles = await rep.$$eval('[id^="btn-tab-"]', els => els.filter(e => !e.hasAttribute('data-mps-oculta')).map(e => e.id.replace('btn-tab-', '')));
        afirmar(visibles.length === 9 && visibles.includes('cxc') && !visibles.includes('importar'), 'Pestañas de Dueño en 07 incorrectas: ' + visibles.join(', '));
        const abierta = await rep.evaluate(() => { const s = [...document.querySelectorAll('.tab-content')].find(x => !x.classList.contains('hidden')); return s ? s.id : ''; });
        afirmar(abierta && abierta !== 'tab-importar', 'Quedó abierta una pestaña oculta: ' + abierta);
        const visibleImportar = async () => rep.evaluate(() => { const b = document.getElementById('btn-tab-importar'); return !!b && getComputedStyle(b).display !== 'none'; });
        afirmar(!(await visibleImportar()), '«Importar Datos» debería estar oculta en la vista Dueño');
        await rep.click('#mps-vertodo');
        afirmar(await visibleImportar(), '«Ver todo» no volvió a mostrar las pestañas ocultas');

        // 4) Nada se bloquea: con «Ver todo» se puede abrir cualquier pestaña.
        await rep.evaluate(() => switchTab('importar'));
        afirmar(await rep.evaluate(() => !document.getElementById('tab-importar').classList.contains('hidden')), 'No se pudo abrir una pestaña de otra vista');

        // 5) La vista es por empresa: en otra pestaña nueva de Ventas, Dueño ve 5 pestañas.
        const ven = await ctx.newPage();
        await abrirModulo(ven, base, VENTAS, { empresaEsperada: 'ALFA PRUEBA' });
        await ven.waitForSelector('#mps-vertodo', { timeout: 15000 });
        const vis01 = await ven.$$eval('[id^="btn-tab-"]', els => els.filter(e => !e.hasAttribute('data-mps-oculta')).length);
        afirmar(vis01 === 5, `Dueño debería ver 5 pestañas en Ventas (ve ${vis01})`);
        sinErrores(errores, 'las vistas por perfil');
      } finally { await ctx.close(); }
    }
  }
];
