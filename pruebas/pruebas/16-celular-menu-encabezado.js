'use strict';
// Celular (390 x 844): sin logo flotante abajo, mismo verde en los 10 encabezados, chat como lengüeta,
// hoja «Más» con la barra a la vista y opción «Módulos», y encabezado que se achica al bajar.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { MODULOS, afirmar, sinErrores } = require('./comun');
const CON_BARRA = ['01', '02', '03', '04', '05'];

async function abrir(navegador, base, archivo) {
  const c = await nuevoContexto(navegador, base);
  const page = await c.ctx.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirModulo(page, base, archivo, { empresaEsperada: 'ALFA PRUEBA' });
  await page.waitForTimeout(1500);
  return { ...c, page };
}

const porModulo = MODULOS.map(([n, archivo]) => ({
  nombre: `Módulo ${n}: sin logo flotante, encabezado verde y chat como lengüeta`,
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx, errores, page } = await abrir(navegador, base, archivo);
    try {
      afirmar(!(await page.$('#sello-mypecar')), 'Sigue el logo pequeño de abajo a la derecha');
      const h = await page.evaluate(() => {
        const e = document.querySelector('header'); const cs = getComputedStyle(e);
        const b = document.getElementById('mpa-btn'); const r = b && b.getBoundingClientRect();
        return { fondo: cs.backgroundImage + ' ' + cs.backgroundColor, clases: e.className, btn: r ? { der: Math.round(innerWidth - r.right), ancho: Math.round(r.width) } : null };
      });
      afirmar(/emerald-700/.test(h.clases) || /emerald/.test(h.clases), 'El encabezado no usa el verde de la aplicación: ' + h.clases);
      afirmar(!/(fuchsia|violet|indigo|orange|amber|cyan|slate-900|teal-800)/.test(h.clases), 'El encabezado conserva un color propio: ' + h.clases);
      if (h.btn) afirmar(h.btn.der <= 1 && h.btn.ancho <= 40, 'El botón del chat no es una lengüeta pegada al borde: ' + JSON.stringify(h.btn));
      const barra = await page.$('#mpm-nav');
      afirmar(CON_BARRA.includes(n) ? !!barra : !barra, `Menú inferior inesperado en el módulo ${n}`);
      sinErrores(errores, `el módulo ${n} en celular`);
    } finally { await ctx.close(); }
  }
}));

const extra = [{
  nombre: 'Celular: la hoja «Más» deja la barra a la vista y trae «Módulos»',
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx, page } = await abrir(navegador, base, MODULOS[2][1]);
    try {
      await page.click('#mpm-nav .mpm-nav-mas');
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const nav = document.getElementById('mpm-nav').getBoundingClientRect();
        const hoja = document.getElementById('mpm-hoja').getBoundingClientRect();
        const a = document.querySelector('#mpm-hoja a.mpm-modulos');
        const el = document.elementFromPoint(nav.left + nav.width / 2, nav.top + nav.height / 2);
        return { navBajo: nav.top, hojaBajo: hoja.bottom, enlace: a && a.getAttribute('href'), tocaNav: !!(el && el.closest('#mpm-nav')) };
      });
      afirmar(r.tocaNav, 'La hoja tapa la barra inferior');
      afirmar(r.hojaBajo <= r.navBajo + 1, 'La hoja invade la barra inferior');
      afirmar(r.enlace === 'modulos.html', 'Falta la opción para volver a Módulos');
      await page.click('#mpm-nav .mpm-nav-mas');
      await page.waitForTimeout(200);
      afirmar(!(await page.$eval('#mpm-hoja', e => e.classList.contains('mpm-abierta'))), 'La hoja no se cierra al tocar Más otra vez');
    } finally { await ctx.close(); }
  }
}, {
  nombre: 'Celular: el encabezado se achica al bajar y vuelve al subir',
  limite: 60,
  async correr({ navegador, base }) {
    const { ctx, page } = await abrir(navegador, base, MODULOS[0][1]);
    try {
      await page.evaluate(() => { document.body.style.minHeight = '3000px'; });
      const caja = () => page.evaluate(() => { const d = document.querySelector('header .mps-derecha'); return d ? d.offsetParent !== null : null; });
      afirmar(await caja(), 'Arriba deben verse los recuadros de datos');
      for (let y = 0; y <= 600; y += 100) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(150); }
      await page.waitForTimeout(200);
      afirmar(!(await caja()), 'Al bajar los recuadros de datos deben ocultarse');
      afirmar(await page.evaluate(() => document.querySelector('header h1').offsetParent !== null), 'El título debe seguir visible');
      for (let y = 600; y >= 400; y -= 50) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(150); }
      await page.waitForTimeout(200);
      afirmar(await caja(), 'Al subir los recuadros deben volver a verse');
    } finally { await ctx.close(); }
  }
}];

module.exports = [...porModulo, ...extra];
