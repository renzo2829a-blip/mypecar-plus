'use strict';
// Cambio de empresa: cada empresa ve solo lo suyo, el encabezado cambia con ella y las otras
// pestañas abiertas se enteran del cambio.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const { EMPRESA_A, EMPRESA_B } = require('../supabase-falso');
const { registrarVenta, ventasReales } = require('./ayudas-ventas');
const VENTAS = '108 01 Registro de Ventas Mypecar Plus.html';
const COMPRAS = '108 02 Registro de Compras Mypecar Plus.html';

async function encabezado(page) { return page.evaluate(() => (document.querySelector('header') || document.body).innerText); }
async function cambiarA(page, base, archivo, empresaId) {
  await page.evaluate((id) => MypecarSync.empresas.seleccionar(id), empresaId);
  await abrirModulo(page, base, archivo, { empresaEsperada: empresaId === EMPRESA_B ? 'BETA PRUEBA' : 'ALFA PRUEBA' });
}

module.exports = [
  {
    nombre: 'Cambio de empresa: los datos y el encabezado de ALFA y BETA no se mezclan',
    async correr({ navegador, base }) {
      const { ctx, errores, sb } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage();
        await abrirModulo(page, base, VENTAS, { empresaEsperada: 'ALFA PRUEBA' });
        await registrarVenta(page, { concepto: 'Venta solo de ALFA', base: 100, igv: 18, numero: 1 });

        await cambiarA(page, base, VENTAS, EMPRESA_B);
        afirmar(/BETA PRUEBA/.test(await encabezado(page)), 'Tras cambiar a BETA, el encabezado no muestra BETA');
        afirmar(!/ALFA/.test(await encabezado(page)), 'Tras cambiar a BETA, el encabezado sigue mostrando ALFA');
        let ventas = await ventasReales(page);
        afirmar(!ventas.includes('Venta solo de ALFA'), 'La venta de ALFA aparece dentro de BETA');
        await registrarVenta(page, { concepto: 'Venta solo de BETA', base: 50, igv: 9, numero: 2 });

        await cambiarA(page, base, VENTAS, EMPRESA_A);
        afirmar(/ALFA PRUEBA/.test(await encabezado(page)), 'Al volver a ALFA, el encabezado no muestra ALFA');
        ventas = await ventasReales(page);
        afirmar(ventas.includes('Venta solo de ALFA'), 'Al volver a ALFA, su venta ya no está');
        afirmar(!ventas.includes('Venta solo de BETA'), 'La venta de BETA aparece dentro de ALFA');

        // En la nube, cada venta quedó guardada con su propia empresa (se espera a que termine de subir).
        await page.waitForFunction(() => MypecarSync.getEstado().pendientesEnCola === 0, null, { timeout: 20000 }).catch(() => {});
        const filaA = sb.db.app_config.find(r => r.empresa_id === EMPRESA_A && /_periods__/.test(r.clave));
        const filaB = sb.db.app_config.find(r => r.empresa_id === EMPRESA_B && /_periods__/.test(r.clave));
        afirmar(filaA && JSON.stringify(filaA.valor).includes('Venta solo de ALFA') && !JSON.stringify(filaA.valor).includes('BETA'), 'En la nube, el periodo de ALFA no tiene solo lo suyo');
        afirmar(filaB && JSON.stringify(filaB.valor).includes('Venta solo de BETA') && !JSON.stringify(filaB.valor).includes('Venta solo de ALFA'), 'En la nube, el periodo de BETA no tiene solo lo suyo: ' + (filaB ? JSON.stringify(filaB.valor).slice(0, 300) : 'no se subió'));
        sinErrores(errores, 'el cambio de empresa');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Cambio de empresa: con dos módulos abiertos, cambiar en uno actualiza el otro',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        const ventas = await ctx.newPage();
        await abrirModulo(ventas, base, VENTAS);
        const compras = await ctx.newPage();
        await abrirModulo(compras, base, COMPRAS, { empresaEsperada: 'ALFA PRUEBA' });
        afirmar(/ALFA PRUEBA/.test(await encabezado(compras)), 'Compras no abrió en ALFA');
        const recarga = compras.waitForEvent('load', { timeout: 20000 });
        await cambiarA(ventas, base, VENTAS, EMPRESA_B);
        await recarga;
        await compras.waitForFunction(() => !document.documentElement.classList.contains('mps-esperando') && /BETA PRUEBA/.test((document.querySelector('header') || document.body).innerText), null, { timeout: 30000 });
        sinErrores(errores, 'los dos módulos abiertos');
      } finally { await ctx.close(); }
    }
  }
];
