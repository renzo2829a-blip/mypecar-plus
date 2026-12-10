'use strict';
// Administración: además de Google, se puede entrar con correo y contraseña (y crear la contraseña por correo).
const { nuevoContexto } = require('../entorno');
const { afirmar } = require('./comun');

module.exports = [{
  nombre: 'Administración: sin sesión ofrece Google y, como segunda opción, correo y contraseña',
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx } = await nuevoContexto(navegador, base);
    try {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: 390, height: 844 });
      const fallos = []; page.on('pageerror', e => fallos.push(String(e)));
      await page.goto(base + '/admin.html');
      await page.waitForSelector('#g', { timeout: 15000 });
      const r = await page.evaluate(() => ({
        correo: !!document.querySelector('#c-mail[type=email]'), clave: !!document.querySelector('#c-clave[type=password]'),
        entrar: (document.getElementById('c-ok') || {}).textContent, olvido: !!document.getElementById('c-olv'),
        ancho: document.documentElement.scrollWidth
      }));
      afirmar(r.correo && r.clave && /correo/i.test(r.entrar) && r.olvido, 'Falta el acceso con correo y contraseña: ' + JSON.stringify(r));
      afirmar(r.ancho <= 392, 'La página se ensancha en el celular');
      // correo vacío en «olvidé»: avisa sin romper
      await page.click('#c-olv');
      await page.waitForSelector('.msg.er', { timeout: 5000 });
      afirmar(/correo/i.test(await page.textContent('.msg.er')), 'No avisa que falta el correo');
      afirmar(fallos.length === 0, 'Errores de JavaScript: ' + fallos.join(' | '));
    } finally { await ctx.close(); }
  }
}];
