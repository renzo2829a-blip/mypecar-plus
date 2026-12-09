'use strict';
// 2026-12-09: Control de Cierre con lista por libro. 05 Personal dice qué asientos corresponden al mes
// y el 04 los cruza con lo guardado en el Diario: muestra qué falta, no deja cerrar con pendientes,
// acepta «No aplica» con motivo y marca PRECIERRE en el Diario cuando solo faltan ajustes.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');

const DIARIO = '108 04 Libro Diario Mypecar Plus.html';

module.exports = [
  {
    nombre: 'Lista de cierre: Personal muestra lo que falta (RxH sin enviar), no deja cerrar, acepta «No aplica» con motivo y luego cierra',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage(); await abrirModulo(page, base, DIARIO);
        await page.waitForTimeout(3000); // la app termina de cargar lo guardado (bandeja, config) poco después de abrir
        await page.evaluate(() => {
          const per = config.periodoActivo, L = [{ cuenta: '62111', debe: 100, haber: 0 }, { cuenta: '411', debe: 0, haber: 100 }];
          bandejaAsientos = { ['personal|Planilla|' + per]: { app: 'personal', origen: 'Planilla', periodo: per, glosa: 'Planilla', lineas: L } };
          esperadosPersonal = { [per]: { lista: [{ origen: 'Planilla', cantidad: 1, motivo: '3 trabajadores' }, { origen: 'Recibos por Honorarios', cantidad: 1, motivo: '2 recibos' }] } };
          asientos.push({ id: 'a1', numero: 1, origen: 'Planilla', glosa: 'Planilla', fecha: per + '-28', lineas: L });
          window.__avisos = []; window.mpsAlerta = (t) => { window.__avisos.push(String(t)); return Promise.resolve(); };
          window.confirm = () => true;
          renderControlCierre();
        });
        await page.evaluate(() => alternarListaCierre('Personal'));
        const texto = await page.evaluate(() => document.getElementById('cierre-libros-lista').textContent);
        afirmar(/Falta enviarlo desde el 05/.test(texto), 'No avisó que falta el asiento de Recibos por Honorarios');
        afirmar(/Registrado ✓/.test(texto), 'No marcó la planilla como registrada');

        await page.evaluate(() => toggleCierreLibro('Personal'));
        const avisos = await page.evaluate(() => window.__avisos);
        afirmar(avisos.length === 1 && /Recibos por Honorarios/.test(avisos[0]), 'Debió avisar que faltan los Recibos por Honorarios: ' + JSON.stringify(avisos));
        let cerrado = await page.evaluate(() => !!(config.cierrePorLibro[config.periodoActivo].Personal || {}).cerrado);
        afirmar(!cerrado, 'Personal se cerró con un asiento pendiente');

        await page.evaluate(() => { window.prompt = () => 'Este mes no hubo recibos pagados'; return marcarNoAplicaCierre(encodeURIComponent('Personal|Recibos por Honorarios')); });
        const marca = await page.evaluate(() => (config.cierreChecklist[config.periodoActivo] || {})['Personal|Recibos por Honorarios']);
        afirmar(marca && marca.motivo, 'No guardó la marca «No aplica» con su motivo');
        await page.evaluate(() => toggleCierreLibro('Personal'));
        cerrado = await page.evaluate(() => !!(config.cierrePorLibro[config.periodoActivo].Personal || {}).cerrado);
        afirmar(cerrado, 'Personal debió cerrarse con todo registrado o marcado «No aplica»');
        sinErrores(errores, 'Lista de cierre de Personal');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Lista de cierre: el Diario pasa a PRECIERRE cuando todo llegó y solo faltan ajustes, y cierra al registrarlos',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage(); await abrirModulo(page, base, DIARIO);
        await page.waitForTimeout(3000); // la app termina de cargar lo guardado (bandeja, config) poco después de abrir
        await page.evaluate(() => {
          bandejaAsientos = {}; window.__avisos = []; window.mpsAlerta = (t) => { window.__avisos.push(String(t)); return Promise.resolve(); };
          window.confirm = () => true; renderControlCierre();
        });
        const pre = await page.evaluate(() => { const L = construirListaCierre('Diario', config.periodoActivo); return { precierre: L.precierre, pend: L.pendientes }; });
        afirmar(pre.precierre && pre.pend >= 1, 'Debió estar en precierre con ajustes pendientes: ' + JSON.stringify(pre));
        const visible = await page.evaluate(() => document.getElementById('cierre-libros-lista').textContent);
        afirmar(/PRECIERRE/.test(visible), 'No se ve la etiqueta PRECIERRE');

        await page.evaluate(() => toggleCierreLibro('Diario'));
        afirmar((await page.evaluate(() => window.__avisos.length)) === 1, 'Debió avisar que faltan los ajustes del Diario');

        await page.evaluate(() => {
          const per = config.periodoActivo;
          asientos.push({ id: 'g1', numero: 1, origen: 'Gastos Reparados', glosa: 'Gastos reparados', fecha: per + '-30', lineas: [] });
          asientos.push({ id: 'g2', numero: 2, origen: 'Cierre de Existencias', glosa: 'Cierre de existencias', fecha: per + '-30', lineas: [] });
        });
        await page.evaluate(() => toggleCierreLibro('Diario'));
        const cerrado = await page.evaluate(() => !!(config.cierrePorLibro[config.periodoActivo].Diario || {}).cerrado);
        afirmar(cerrado, 'El Diario debió cerrarse con los ajustes registrados');
        sinErrores(errores, 'Lista de cierre del Diario');
      } finally { await ctx.close(); }
    }
  }
];
