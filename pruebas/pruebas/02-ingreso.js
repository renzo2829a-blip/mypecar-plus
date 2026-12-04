'use strict';
// El ingreso y los controles de acceso: nadie debe ver datos sin sesión, sin empresa autorizada
// o sin permiso para el módulo.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const { EMPRESA_A } = require('../supabase-falso');
const VENTAS = '108 01 Registro de Ventas Mypecar Plus.html';

// "Bloqueado" = una pantalla de ingreso o de bloqueo tapa toda la ventana y el módulo no cargó los datos de la empresa.
async function paginaOculta(page) {
  return page.evaluate(() => {
    const o = [...document.querySelectorAll('.mps-overlay')].find(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
    if (!o) return false;
    const r = o.getBoundingClientRect();
    const tapaTodo = r.width >= window.innerWidth * 0.95 && r.height >= window.innerHeight * 0.95;
    const sinDatos = typeof config === 'undefined' || !config.razonSocial;
    return tapaTodo && sinDatos;
  });
}

module.exports = [
  {
    nombre: 'Ingreso: sin sesión se pide iniciar sesión y no se muestran datos; con contraseña y empresa elegida, el módulo abre',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base, { sesion: false, empresa: null });
      try {
        const page = await ctx.newPage();
        await abrirModulo(page, base, VENTAS, { esperarIngreso: false });
        await page.waitForSelector('.mps-overlay #mps-link-pass', { timeout: 20000 });
        afirmar(await paginaOculta(page), 'Sin sesión, el contenido del módulo quedó visible detrás del ingreso');
        await page.click('#mps-link-pass');
        await page.fill('#mps-email', 'prueba@mypecar.test');
        await page.fill('#mps-pass', 'clave-de-prueba');
        const acepto = await page.$('#mps-acepto');
        if (acepto && !(await acepto.isChecked())) await acepto.check();
        await page.click('#mps-btn-login');
        await page.waitForSelector('.mps-empresa-item', { timeout: 20000 });
        const nombres = await page.$$eval('.mps-empresa-nombre', els => els.map(e => e.textContent.trim()));
        afirmar(nombres.includes('ALFA PRUEBA') && nombres.includes('BETA PRUEBA'), 'La lista de empresas no muestra las empresas del usuario: ' + nombres.join(', '));
        await page.click('.mps-empresa-item:has-text("ALFA PRUEBA")');
        await page.waitForFunction(() => !document.documentElement.classList.contains('mps-esperando') && !!document.querySelector('[data-mps-extra], #mps-barra'), null, { timeout: 30000 });
        const activa = await page.evaluate(() => MypecarSync.empresas.activaId());
        afirmar(activa === 'eeeeeeee-0000-4000-8000-00000000000a', 'Después de elegir ALFA, la empresa activa es otra: ' + activa);
        sinErrores(errores, 'el ingreso');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Ingreso: una empresa no autorizada queda bloqueada y no muestra sus datos',
    async correr({ navegador, base }) {
      const { ctx, sb } = await nuevoContexto(navegador, base);
      try {
        sb.db.empresas.find(e => e.id === EMPRESA_A).estado = 'pendiente';
        const page = await ctx.newPage();
        await abrirModulo(page, base, VENTAS, { esperarIngreso: false });
        await page.waitForSelector('.mps-overlay', { state: 'visible', timeout: 20000 });
        await page.waitForTimeout(1500);
        afirmar(await paginaOculta(page), 'Una empresa pendiente de aprobación dejó ver el módulo');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Ingreso: un usuario sin permiso para el módulo queda bloqueado',
    async correr({ navegador, base }) {
      const { ctx, sb } = await nuevoContexto(navegador, base);
      try {
        sb.definirRpc('usuario_tiene_acceso_app', () => false);
        const page = await ctx.newPage();
        await abrirModulo(page, base, VENTAS, { esperarIngreso: false });
        await page.waitForSelector('.mps-overlay', { state: 'visible', timeout: 20000 });
        await page.waitForTimeout(1500);
        afirmar(await paginaOculta(page), 'Un usuario sin permiso para Ventas pudo ver el módulo');
      } finally { await ctx.close(); }
    }
  }
];
