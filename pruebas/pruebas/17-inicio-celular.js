'use strict';
// Pantalla de inicio en celular (390 x 844): primero la vista y los módulos (2 por fila, sin frases largas),
// después el resumen del mes, y al final «Mi empresa» y los avisos.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');

module.exports = [{
  nombre: 'Inicio en celular: los módulos van primero y en dos columnas, el resumen después',
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx, errores } = await nuevoContexto(navegador, base);
    try {
      const pre = await ctx.newPage(); // inicia sesión con la empresa de prueba
      await abrirModulo(pre, base, '108 01 Registro de Ventas Mypecar Plus.html', { empresaEsperada: 'ALFA PRUEBA' });
      const page = await ctx.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(base + '/modulos.html');
      await page.waitForSelector('#mps-vista-selector [data-vista="duenio"]', { timeout: 15000 });
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const top = s => { const e = document.querySelector(s); return e && e.offsetParent !== null ? Math.round(e.getBoundingClientRect().top + scrollY) : null; };
        const mods = [...document.querySelectorAll('nav.grid > a.mod')].map(a => Math.round(a.getBoundingClientRect().left));
        const desc = document.querySelector('.mps-vista-op span');
        const ops = [...document.querySelectorAll('.mps-vista-op')].map(b => Math.round(b.getBoundingClientRect().top));
        return { grid: top('nav.grid'), tablero: top('#mps-tablero'), miempresa: top('#mps-abrir-mi-empresa'), nota: top('.nota-primera'),
          columnas: new Set(mods).size, descVisible: !!(desc && desc.offsetParent !== null), vistaEnUnaFila: new Set(ops).size === 1,
          ancho: document.documentElement.scrollWidth };
      });
      afirmar(r.columnas === 2, 'Los módulos no están en 2 columnas: ' + JSON.stringify(r));
      afirmar(!r.descVisible && r.vistaEnUnaFila, 'La vista debe verse como 3 botones en una fila: ' + JSON.stringify(r));
      afirmar(r.grid !== null && r.grid < 420, 'Los módulos deben empezar arriba: ' + JSON.stringify(r));
      if (r.tablero !== null) afirmar(r.tablero > r.grid, 'El resumen debe ir después de los módulos: ' + JSON.stringify(r));
      afirmar(r.miempresa > r.grid && r.nota > r.miempresa, 'Mi empresa y los avisos van al final: ' + JSON.stringify(r));
      afirmar(r.ancho <= 392, 'La pantalla se ensancha en el celular: ' + r.ancho);
      sinErrores(errores, 'la pantalla de inicio en celular');
    } finally { await ctx.close(); }
  }
}];
