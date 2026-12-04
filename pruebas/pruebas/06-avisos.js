'use strict';
// H-08, primera tanda: los avisos informativos ya no usan la ventana alert() del navegador.
// Se muestran dentro de la página, no la congelan y se cierran con «Entendido», Enter o Esc.
const fs = require('fs');
const path = require('path');
const { nuevoContexto, abrirModulo, RAIZ_SITIO } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const VENTAS = '108 01 Registro de Ventas Mypecar Plus.html';

module.exports = [
  {
    nombre: 'Avisos: ningún módulo ni archivo compartido usa alert() del navegador',
    async correr() {
      const archivos = fs.readdirSync(RAIZ_SITIO).filter(f => /^108 .*\.html$|^mypecar-.*\.js$/.test(f));
      const malos = [];
      archivos.forEach(f => {
        fs.readFileSync(path.join(RAIZ_SITIO, f), 'utf8').split('\n').forEach((l, i) => {
          const t = l.trim();
          if (t.startsWith('//') || t.startsWith('*')) return;
          const sinRespaldo = l.replace(/\.alert\.bind\(/g, '');
          if (/(^|[^\w.])alert\(/.test(sinRespaldo)) malos.push(`${f}:${i + 1}`);
        });
      });
      afirmar(!malos.length, 'Todavía hay alert() del navegador en: ' + malos.join(', '));
    }
  },
  {
    nombre: 'Avisos: el aviso propio se muestra en la página, no la congela y se cierra con Entendido o Enter',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      const nativos = [];
      try {
        const page = await ctx.newPage();
        page.on('dialog', d => nativos.push(d.type()));
        await abrirModulo(page, base, VENTAS, { empresaEsperada: 'ALFA PRUEBA' });
        // Dos avisos seguidos: se muestran uno tras otro.
        await page.evaluate(() => { window.__cerrados = 0; mpsAlerta('⚠ Primer aviso\n\nTexto con <b>etiquetas</b> que no deben interpretarse.').then(() => window.__cerrados++); mpsAlerta('Segundo aviso').then(() => window.__cerrados++); });
        await page.waitForSelector('.mps-av', { timeout: 5000 });
        afirmar(await page.evaluate(() => document.querySelectorAll('.mps-av').length) === 1, 'Se mostraron dos avisos a la vez');
        const titulo = await page.textContent('.mps-av h2');
        const cuerpo = await page.textContent('.mps-av .mps-av-txt');
        afirmar(titulo.trim() === 'Primer aviso', 'Título del aviso incorrecto: ' + titulo);
        afirmar(cuerpo.includes('<b>etiquetas</b>'), 'El texto del aviso se interpretó como HTML');
        afirmar(await page.evaluate(() => document.querySelector('.mps-av').classList.contains('adv')), 'Un aviso con ⚠ no se marca como advertencia');
        // La página sigue respondiendo con el aviso abierto.
        afirmar(await page.evaluate(() => typeof sales !== 'undefined' && 1 + 1 === 2), 'La página quedó congelada');
        await page.click('.mps-av button');
        await page.waitForFunction(() => /Segundo aviso/.test((document.querySelector('.mps-av') || {}).textContent || ''), null, { timeout: 5000 });
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => !document.querySelector('.mps-av') && window.__cerrados === 2, null, { timeout: 5000 });
        afirmar(!nativos.length, 'Apareció una ventana nativa del navegador: ' + nativos.join(', '));
        sinErrores(errores, 'los avisos');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Avisos: un aviso real de 01 Ventas (reparar nombres sin nada que reparar) usa el aviso propio',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      const nativos = [];
      try {
        const page = await ctx.newPage();
        page.on('dialog', d => { nativos.push(d.type() + ': ' + d.message().slice(0, 60)); });
        await abrirModulo(page, base, VENTAS, { empresaEsperada: 'ALFA PRUEBA' });
        await page.evaluate(() => { repararNombresDanados(); });
        await page.waitForSelector('.mps-av', { timeout: 8000 });
        afirmar(/No encontré nombres de clientes/.test(await page.textContent('.mps-av')), 'El aviso de 01 no muestra el mensaje esperado');
        afirmar(!nativos.some(n => /^alert/.test(n)), 'Se usó alert() del navegador: ' + nativos.join(' | '));
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('.mps-av'), null, { timeout: 5000 });
        sinErrores(errores, 'el aviso de 01 Ventas');
      } finally { await ctx.close(); }
    }
  }
];
