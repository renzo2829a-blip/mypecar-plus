'use strict';
// H-10 (2026-12-09): «Mi empresa». Los datos de la empresa se escriben una sola vez y pasan solos a
// los módulos; en Ajustes de cada módulo quedan de solo lectura. La pantalla muestra además qué le
// falta configurar a cada módulo. Solo el dueño puede cambiar los datos.
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const { EMPRESA_A } = require('../supabase-falso');

const VENTAS = '108 01 Registro de Ventas Mypecar Plus.html';

module.exports = [
  {
    nombre: 'Mi empresa: el dueño cambia el nombre comercial una vez y llega a los módulos; en Ajustes queda de solo lectura',
    async correr({ navegador, base }) {
      const { ctx, sb, errores } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage();
        await page.goto(base + '/modulos.html');
        await page.waitForSelector('#mps-abrir-mi-empresa', { timeout: 20000 });
        await page.waitForFunction(() => window.MypecarSync && window.MypecarSync.empresas && window.MypecarSync.empresas.activaId(), null, { timeout: 20000 });
        await page.click('#mps-abrir-mi-empresa');
        await page.waitForSelector('#mpe-razon', { timeout: 15000 });
        afirmar((await page.inputValue('#mpe-ruc')) === '20999999901', 'No muestra el RUC oficial de la empresa');
        await page.fill('#mpe-nombre', 'ALFA RENOVADA');
        await page.click('#mpe-guardar');
        await page.waitForFunction(() => /Guardado/.test(document.getElementById('mpe-msg').textContent), null, { timeout: 15000 });
        const emp = sb.db.empresas.find(e => e.id === EMPRESA_A);
        afirmar(emp.nombre_comercial === 'ALFA RENOVADA', 'No se guardó el nombre comercial en la ficha oficial: ' + emp.nombre_comercial);
        afirmar(emp.ruc === '20999999901', 'El RUC cambió sin pedirlo');

        // Un RUC con dígito verificador incorrecto no se acepta.
        await page.fill('#mpe-ruc', '20999999900');
        await page.click('#mpe-guardar');
        await page.waitForFunction(() => /no es válido/.test(document.getElementById('mpe-msg').textContent), null, { timeout: 5000 });
        afirmar(sb.db.empresas.find(e => e.id === EMPRESA_A).ruc === '20999999901', 'Se guardó un RUC inválido');

        // El módulo de Ventas recibe el dato y lo muestra bloqueado en Ajustes.
        const v = await ctx.newPage();
        await abrirModulo(v, base, VENTAS);
        await v.waitForFunction(() => { try { return config.nombreComercial === 'ALFA RENOVADA'; } catch (e) { return false; } }, null, { timeout: 25000 });
        await v.evaluate(() => switchTab('settings'));
        await v.waitForSelector('#mpe-tarjeta', { timeout: 10000 });
        afirmar(await v.evaluate(() => document.getElementById('set-razon-social').readOnly && document.getElementById('set-ruc').readOnly), 'Los datos de la empresa siguen editables en Ajustes de Ventas');
        sinErrores(errores, 'Mi empresa');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Mi empresa: muestra qué le falta configurar a cada módulo y avisa si están en periodos distintos',
    async correr({ navegador, base }) {
      const { ctx, sb, errores } = await nuevoContexto(navegador, base);
      try {
        const ahora = new Date().toISOString();
        sb.db.app_config.push(
          { empresa_id: EMPRESA_A, app: 'diario', clave: 'libro_diario_config', valor: { ruc: '20999999901', razonSocial: 'X', periodoActivo: '2026-11' }, actualizado_en: ahora },
          { empresa_id: EMPRESA_A, app: 'ventas', clave: 'vendepollo_config', valor: { ruc: '20999999901', razonSocial: 'X', periodoActivo: '2026-12', igvRate: 0.18, tiposVenta: ['Contado'] }, actualizado_en: ahora }
        );
        const page = await ctx.newPage();
        await page.goto(base + '/modulos.html');
        await page.waitForFunction(() => window.MypecarMiEmpresa && window.MypecarSync && window.MypecarSync.empresas.activaId(), null, { timeout: 20000 });
        await page.evaluate(() => window.MypecarMiEmpresa.abrir());
        await page.waitForSelector('[data-mpe-mod="04"]', { timeout: 15000 });
        const t04 = await page.textContent('[data-mpe-mod="04"]');
        afirmar(/Falta: Régimen tributario/.test(t04), 'No avisa que al 04 le falta el régimen tributario: ' + t04);
        const t01 = await page.textContent('[data-mpe-mod="01"]');
        afirmar(!/Falta/.test(t01) && /IGV 18%/.test(t01), 'Ventas debió verse configurado: ' + t01);
        const todo = await page.textContent('#mpe-modulos');
        afirmar(/no están en el mismo periodo/.test(todo), 'No avisa que los módulos están en periodos distintos');
        sinErrores(errores, 'Mi empresa (estado de módulos)');
      } finally { await ctx.close(); }
    }
  },
  {
    nombre: 'Mi empresa: quien no es dueño ve los datos pero no puede cambiarlos',
    async correr({ navegador, base }) {
      const { ctx, sb, errores } = await nuevoContexto(navegador, base);
      try {
        sb.definirRpc('soy_owner_de_empresa', () => false);
        const page = await ctx.newPage();
        await page.goto(base + '/modulos.html');
        await page.waitForFunction(() => window.MypecarMiEmpresa && window.MypecarSync && window.MypecarSync.empresas.activaId(), null, { timeout: 20000 });
        await page.evaluate(() => window.MypecarMiEmpresa.abrir());
        await page.waitForSelector('#mpe-razon', { timeout: 15000 });
        afirmar(await page.evaluate(() => document.getElementById('mpe-razon').readOnly), 'Quien no es dueño puede editar la razón social');
        afirmar(!(await page.$('#mpe-guardar')), 'Quien no es dueño ve el botón Guardar');
        sinErrores(errores, 'Mi empresa (no dueño)');
      } finally { await ctx.close(); }
    }
  }
];
