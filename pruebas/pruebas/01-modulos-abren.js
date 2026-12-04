'use strict';
// Cada uno de los 10 módulos debe abrir con sesión iniciada, pasar el control de acceso,
// mostrar el globito con el nombre de la empresa activa y no tener errores de JavaScript.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { MODULOS, afirmar, sinErrores } = require('./comun');

module.exports = MODULOS.map(([n, archivo]) => ({
  nombre: `Módulo ${n} abre sin errores y muestra la empresa activa`,
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx, errores } = await nuevoContexto(navegador, base);
    try {
      const page = await ctx.newPage();
      await abrirModulo(page, base, archivo, { empresaEsperada: 'ALFA PRUEBA' });
      await page.waitForTimeout(1500); // deja correr lo que se programa justo después de abrir
      const encabezado = await page.evaluate(() => { const h = document.querySelector('header') || document.getElementById('mps-barra') || document.body; return h.innerText; });
      afirmar(/ALFA PRUEBA|EMPRESA PRUEBA ALFA/i.test(encabezado || ''), `El encabezado no muestra la empresa activa ALFA (muestra: "${(encabezado || '').slice(0, 160).replace(/\s+/g, ' ')}")`);
      const bloqueo = await page.$('.mps-overlay');
      afirmar(!bloqueo || !(await bloqueo.isVisible()), 'Quedó una pantalla de bloqueo encima del módulo');
      sinErrores(errores, `el módulo ${n}`);
    } finally { await ctx.close(); }
  }
}));
