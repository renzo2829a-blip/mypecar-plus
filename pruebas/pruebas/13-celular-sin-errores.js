'use strict';
// Los 10 módulos deben abrir en una pantalla de celular (390 x 844) sin errores de JavaScript,
// con la barra de la empresa visible y sin pantalla de bloqueo encima.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { MODULOS, afirmar, sinErrores } = require('./comun');

module.exports = MODULOS.map(([n, archivo]) => ({
  nombre: `Módulo ${n} abre sin errores en pantalla de celular`,
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx, errores } = await nuevoContexto(navegador, base);
    try {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      await abrirModulo(page, base, archivo, { empresaEsperada: 'ALFA PRUEBA' });
      await page.waitForTimeout(1500);
      const bloqueo = await page.$('.mps-overlay');
      afirmar(!bloqueo || !(await bloqueo.isVisible()), 'Quedó una pantalla de bloqueo encima del módulo');
      const ancho = await page.evaluate(() => window.innerWidth);
      afirmar(ancho <= 400, `La ventana del celular no quedó en 390 de ancho (quedó en ${ancho})`);
      sinErrores(errores, `el módulo ${n} en celular`);
    } finally { await ctx.close(); }
  }
}));
