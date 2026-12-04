'use strict';
// Ficha del trabajador: datos opcionales para T-Registro y AFP Net (tipo de documento, apellidos por
// separado, sexo, nacionalidad, ocupación, tipo de contrato y CUSPP).
const { nuevoContexto, abrirModulo } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const PERSONAL = '108 05 Personal Mypecar Plus.html';

async function llenar(page, v) {
  await page.evaluate((v) => {
    switchTab('ficha');
    const set = (id, val) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = !!val; else e.value = val; e.dispatchEvent(new Event('change', { bubbles: true })); };
    Object.keys(v).forEach(k => set(k, v[k]));
  }, v);
}
async function guardar(page) { await page.evaluate(() => document.getElementById('form-trabajador').requestSubmit()); await page.waitForTimeout(600); }

module.exports = [
  {
    nombre: 'Ficha del trabajador: guarda y vuelve a mostrar los datos para T-Registro y AFP Net, y valida documento y CUSPP',
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage();
        await abrirModulo(page, base, PERSONAL, { empresaEsperada: 'ALFA PRUEBA' });
        await page.waitForTimeout(2500);
        const base1 = { 'trab-nombres': 'MARIA', 'trab-apellidos': '', 'trab-ap-paterno': 'quispe', 'trab-ap-materno': 'mamani',
          'trab-cargo': 'Cajera', 'trab-fecha-ingreso': '2026-03-01', 'trab-sueldo-basico': '1200', 'trab-sexo': 'F', 'trab-nacionalidad': 'Peruana',
          'trab-ocupacion': 'Cajero', 'trab-tipo-contrato': 'plazo_fijo', 'trab-sistema-pension': 'AFP', 'trab-afp': 'prima', 'trab-cuspp': '512345abcde1' };

        // 1) DNI con 7 dígitos: no se guarda.
        await llenar(page, { ...base1, 'trab-tipo-doc': 'DNI', 'trab-dni': '1234567' });
        await guardar(page);
        afirmar(!(await page.evaluate(() => trabajadores.some(t => t.nombres === 'MARIA'))), 'Se guardó un DNI de 7 dígitos');

        // 2) CUSPP corto: no se guarda.
        await llenar(page, { ...base1, 'trab-tipo-doc': 'DNI', 'trab-dni': '12345678', 'trab-cuspp': 'ABC' });
        await guardar(page);
        afirmar(!(await page.evaluate(() => trabajadores.some(t => t.nombres === 'MARIA'))), 'Se guardó un CUSPP inválido');

        // 3) Datos correctos: se guardan todos y "Apellidos" se arma con paterno + materno.
        await llenar(page, { ...base1, 'trab-tipo-doc': 'DNI', 'trab-dni': '12345678' });
        await guardar(page);
        const t = await page.evaluate(() => trabajadores.find(x => x.nombres === 'MARIA'));
        afirmar(t, 'No se guardó el trabajador con datos correctos');
        afirmar(t.apellidos === 'QUISPE MAMANI' && t.apellidoPaterno === 'QUISPE' && t.apellidoMaterno === 'MAMANI', 'Apellidos mal guardados: ' + JSON.stringify([t.apellidos, t.apellidoPaterno, t.apellidoMaterno]));
        afirmar(t.tipoDocumento === 'DNI' && t.sexo === 'F' && t.nacionalidad === 'Peruana' && t.ocupacion === 'Cajero' && t.tipoContrato === 'plazo_fijo' && t.cuspp === '512345ABCDE1', 'Faltan datos opcionales: ' + JSON.stringify(t));

        // 4) Al editar, los datos vuelven al formulario.
        await page.evaluate((id) => { cancelarEdicionTrabajador(); editarTrabajador(id); }, t.id);
        const f = await page.evaluate(() => ['trab-tipo-doc', 'trab-ap-paterno', 'trab-ap-materno', 'trab-sexo', 'trab-tipo-contrato', 'trab-cuspp'].map(id => document.getElementById(id).value));
        afirmar(f.join('|') === 'DNI|QUISPE|MAMANI|F|plazo_fijo|512345ABCDE1', 'Al editar no se cargan los datos: ' + f.join('|'));

        // 5) Carné de extranjería: acepta letras y números y llega a la PLAME como tipo 04.
        await page.evaluate(() => cancelarEdicionTrabajador());
        await llenar(page, { ...base1, 'trab-nombres': 'JOSE', 'trab-ap-paterno': 'DIAZ', 'trab-ap-materno': 'RUIZ', 'trab-tipo-doc': 'CE', 'trab-dni': '001234567', 'trab-cuspp': '' });
        afirmar(await page.evaluate(() => document.getElementById('trab-dni').maxLength) === 12, 'Con carné de extranjería el campo debería aceptar hasta 12 caracteres');
        await guardar(page);
        const ce = await page.evaluate(() => trabajadores.find(x => x.nombres === 'JOSE'));
        afirmar(ce && ce.tipoDocumento === 'CE' && ce.dni === '001234567', 'No se guardó el trabajador con carné de extranjería');
        const linea = await page.evaluate(() => MypecarPlame.generar({ ruc: '20999999901', periodo: '2026-12', trabajadores: [{ nombre: 'JOSE', tipoDoc: 'CE', numDoc: '001234567', dias: 30, montos: { sueldo: 1200 } }] }).archivos[0].contenido);
        afirmar(linea.startsWith('04|001234567|0121|'), 'El carné de extranjería no sale como tipo 04 en la PLAME: ' + linea);

        // 6) Una ficha antigua (sin los datos nuevos) sigue funcionando y sugiere paterno y materno.
        await page.evaluate(() => { trabajadores.push({ id: 777, nombres: 'ANA', apellidos: 'TORRES VEGA', dni: '87654321', cargo: 'x', fechaIngreso: '2026-01-01', sueldoBasico: 1130, regimenLaboral: 'general', sistemaPension: 'ONP' }); cancelarEdicionTrabajador(); editarTrabajador(777); });
        const sug = await page.evaluate(() => [document.getElementById('trab-tipo-doc').value, document.getElementById('trab-ap-paterno').placeholder, document.getElementById('trab-ap-materno').placeholder]);
        afirmar(sug.join('|') === 'DNI|TORRES|VEGA', 'La ficha antigua no se abre bien: ' + sug.join('|'));
        sinErrores(errores, 'la ficha del trabajador');
      } finally { await ctx.close(); }
    }
  }
];
