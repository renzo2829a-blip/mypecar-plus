'use strict';
// El recorrido contable principal: una venta registrada en 01 llega sola a la bandeja
// "Asientos por recibir" del 04, se registra con un clic y el asiento queda cuadrado.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const { registrarVenta } = require('./ayudas-ventas');

module.exports = [
  {
    nombre: 'Contabilidad: una venta de 01 llega al Libro Diario y el asiento cuadra (Debe = Haber)',
    limite: 120,
    async correr({ navegador, base }) {
      const { ctx, errores, sb } = await nuevoContexto(navegador, base);
      try {
        const ventas = await ctx.newPage();
        await abrirModulo(ventas, base, '108 01 Registro de Ventas Mypecar Plus.html');
        await registrarVenta(ventas, { concepto: 'Venta para el Diario', base: 100, igv: 18, numero: 10 });
        await ventas.evaluate(() => MypecarSync.enlace.publicarTodo());
        const inicio = Date.now();
        while (!sb.db.app_config.some(r => r.app === 'ventas' && r.clave === 'snap_asientos')) {
          if (Date.now() - inicio > 20000) throw new Error('01 Ventas no envió su asiento resumen a la nube');
          await ventas.waitForTimeout(500);
          await ventas.evaluate(() => MypecarSync.enlace.publicarTodo());
        }

        const diario = await ctx.newPage();
        await abrirModulo(diario, base, '108 04 Libro Diario Mypecar Plus.html');
        await diario.evaluate(() => switchTab('shortcuts'));
        await diario.evaluate(() => actualizarBandejaAsientos());
        await diario.waitForFunction(() => /01 Ventas/.test(document.getElementById('bandeja-asientos-lista').innerText), null, { timeout: 20000 }).catch(() => {});
        const lista = await diario.textContent('#bandeja-asientos-lista');
        afirmar(/01 Ventas/.test(lista) && /118\.00/.test(lista) && /Nuevo/.test(lista), 'La bandeja del 04 no muestra la venta como asiento nuevo de S/ 118.00: ' + lista.replace(/\s+/g, ' ').slice(0, 200));

        const k = await diario.evaluate(() => Object.keys(bandejaAsientos).find(x => x.indexOf('ventas|') === 0));
        await diario.evaluate((k) => cargarDesdeBandeja(encodeURIComponent(k)), k);
        await diario.waitForTimeout(800);
        await diario.evaluate(() => document.getElementById('form-asiento').requestSubmit());
        await diario.waitForFunction(() => asientos.some(a => a.origen === 'Resumen Ventas'), null, { timeout: 15000 });
        const r = await diario.evaluate(() => {
          const a = asientos.find(x => x.origen === 'Resumen Ventas');
          const d = a.lineas.reduce((s, l) => s + (+l.debe || 0), 0), h = a.lineas.reduce((s, l) => s + (+l.haber || 0), 0);
          return { d: Math.round(d * 100) / 100, h: Math.round(h * 100) / 100, n: asientos.filter(x => x.origen === 'Resumen Ventas').length };
        });
        afirmar(r.n === 1, `El asiento de ventas quedó registrado ${r.n} veces`);
        afirmar(r.d === r.h, `El asiento no cuadra: Debe ${r.d} y Haber ${r.h}`);
        afirmar(r.d >= 118, `El asiento no recoge el total de la venta (Debe ${r.d})`);
        await diario.waitForFunction(() => /Registrado/.test(document.getElementById('bandeja-asientos-lista').innerText), null, { timeout: 10000 });
        sinErrores(errores, 'el recorrido venta → Libro Diario');
      } finally { await ctx.close(); }
    }
  }
];
