'use strict';
// H-01 (2026-12-09): cada reporte tiene un solo lugar oficial, 07 Reportes. El 04 ya no muestra las
// diez pestañas repetidas; «Reportes y EEFF» lleva al 07. Quien no tiene acceso al 07 los sigue
// viendo en el 04. Punto de Equilibrio queda en el 04 porque ahí se configuran los costos.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');

const DIARIO = '108 04 Libro Diario Mypecar Plus.html';
const RETIRADAS = ['mayor', 'balancecomp', 'situacion', 'notaseeff', 'resultados', 'patrimonio', 'flujoefectivo', 'flujocaja', 'informe', 'impuestos'];

async function botonesVisibles(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('[id^="btn-tab-"]'))
    .filter(b => b.offsetParent !== null || (b.closest('.mps-grupo-menu') && !b.closest('#h01-retirados')))
    .map(b => b.id.replace('btn-tab-', '')));
}

module.exports = [
  {
    nombre: 'Reportes en un solo lugar: el 04 ya no muestra los diez reportes repetidos y los abre en 07',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage(); await abrirModulo(page, base, DIARIO);
        const visibles = await botonesVisibles(page);
        RETIRADAS.forEach(t => afirmar(visibles.indexOf(t) === -1, 'Sigue visible en 04 la pestaña repetida: ' + t));
        ['dashboard', 'shortcuts', 'diario', 'reportes', 'puntoequilibrio', 'settings'].forEach(t =>
          afirmar(visibles.indexOf(t) !== -1, 'Falta en 04 la pestaña: ' + t));
        afirmar(visibles.length <= 13, 'El 04 todavía tiene demasiadas pestañas: ' + visibles.length);

        await page.evaluate(() => switchTab('reportes'));
        await page.waitForSelector('#h01-tarjetas button[data-h01="resultados"]', { timeout: 10000 });
        await page.waitForFunction(() => /07 Reportes/.test(document.querySelector('#h01-tarjetas').textContent), null, { timeout: 10000 });
        await Promise.all([
          page.waitForURL(/108%2007%20Reportes|108 07 Reportes/, { timeout: 20000 }),
          page.click('#h01-tarjetas button[data-h01="resultados"]')
        ]);
        afirmar(/[?&]tab=resultados/.test(page.url()), 'No abrió el Estado de Resultados del 07: ' + page.url());
        await page.waitForFunction(() => { const s = document.getElementById('tab-resultados'); return s && !s.classList.contains('hidden'); }, null, { timeout: 25000 });

        // Un enlace antiguo a una pestaña retirada (p. ej. desde una alerta) también va al 07.
        const p2 = await ctx.newPage(); await abrirModulo(p2, base, DIARIO);
        await Promise.all([
          p2.waitForURL(/tab=flujocaja/, { timeout: 20000 }),
          p2.evaluate(() => switchTab('flujoefectivo'))
        ]);
        sinErrores(errores, '04 → 07');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Reportes en un solo lugar: sin acceso al 07, los reportes se siguen viendo dentro del 04',
    async correr({ navegador, base }) {
      const { ctx, sb, errores } = await nuevoContexto(navegador, base);
      try {
        sb.definirRpc('usuario_tiene_acceso_app', (c) => c.p_app !== 'reportes');
        const page = await ctx.newPage(); await abrirModulo(page, base, DIARIO);
        await page.evaluate(() => switchTab('reportes'));
        await page.waitForFunction(() => !document.getElementById('h01-sin07').classList.contains('hidden'), null, { timeout: 15000 });
        await page.click('#h01-tarjetas button[data-h01="situacion"]');
        await page.waitForFunction(() => !document.getElementById('tab-situacion').classList.contains('hidden'), null, { timeout: 10000 });
        afirmar(/108 04|108%2004/.test(page.url()), 'Sin acceso al 07 no debió salir del 04: ' + page.url());
        sinErrores(errores, '04 sin acceso a 07');
      } finally { await ctx.close(); }
    }
  }
];
