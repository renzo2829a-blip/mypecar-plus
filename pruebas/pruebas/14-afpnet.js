'use strict';
// H-04: planilla para AFPnet (texto de ancho fijo, 141 caracteres por línea, según la guía de AFPnet).
const path = require('path');
const { nuevoContexto, abrirModulo, RAIZ_SITIO } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const PERSONAL = '108 05 Personal Mypecar Plus.html';

module.exports = [
  {
    nombre: 'AFPnet: el generador respeta posiciones, ceros, centavos sin punto y códigos de AFP y documento',
    async correr() {
      const A = require(path.join(RAIZ_SITIO, 'mypecar-afpnet.js'));
      const r = A.generar({
        ruc: '20999999901', periodo: '2026-12',
        trabajadores: [
          { nombres: 'José Ángel', apellidoPaterno: 'Núñez', apellidoMaterno: 'Quispe', tipoDoc: 'DNI', numDoc: '01234567', cuspp: '123456ABCDE1', afp: 'integra', vigente: true, inicia: true, cesa: false, remuneracion: 1130.2 },
          { nombres: 'Mary', apellidoPaterno: 'Smith', apellidoMaterno: '', tipoDoc: 'CE', numDoc: '001234567', cuspp: '', afp: 'habitat', vigente: true, inicia: false, cesa: true, remuneracion: 600.2, excepcion: 'l' }
        ]
      });
      afirmar(r.archivo.nombre === 'AFPnet_20999999901_202612.txt', 'Nombre incorrecto: ' + r.archivo.nombre);
      const l = r.archivo.contenido.split('\r\n').filter(Boolean);
      afirmar(l.length === 2 && l.every(x => x.length === 141), 'Cada línea debe medir 141 caracteres: ' + l.map(x => x.length));
      const a = l[0];
      afirmar(a.slice(0, 5) === '00001' && a.slice(5, 17) === '123456ABCDE1', 'Secuencia o CUSPP mal ubicados');
      afirmar(a[17] === '0' && a.slice(18, 38) === '01234567'.padEnd(20), 'Tipo de documento o número mal ubicados (el cero inicial del DNI debe conservarse)');
      afirmar(a.slice(38, 58) === 'NUNEZ'.padEnd(20) && a.slice(58, 78) === 'QUISPE'.padEnd(20) && a.slice(78, 98) === 'JOSE ANGEL'.padEnd(20), 'Nombres sin tildes y en mayúsculas');
      afirmar(a.slice(98, 102) === 'SSN ', 'Relación laboral / inicio / cese / excepción: ' + JSON.stringify(a.slice(98, 102)));
      afirmar(a.slice(102, 111) === '000113020' && a.slice(111, 138) === '0'.repeat(27), 'Remuneración asegurable 1130.20 debía ser 000113020 y los voluntarios cero');
      afirmar(a.slice(138, 141) === 'NIN', 'Tipo de trabajo N y AFP IN: ' + a.slice(138));
      const b = l[1];
      afirmar(b.slice(0, 5) === '00002' && b.slice(5, 17) === ' '.repeat(12) && b[17] === '1', 'Segunda línea: secuencia, CUSPP vacío o CE mal');
      afirmar(b.slice(98, 102) === 'SNSL', 'Segunda línea: relación/inicio/cese/excepción L: ' + JSON.stringify(b.slice(98, 102)));
      afirmar(b.slice(102, 111) === '000060020' && b.slice(139) === 'HA', 'Segunda línea: 600.20 → 000060020 y AFP HA');
      afirmar(r.avisos.some(x => /Smith|SMITH|Mary/i.test(x.texto) && /CUSPP/.test(x.texto)), 'Debía avisar que falta el CUSPP de la segunda persona');
    }
  },
  {
    nombre: 'AFPnet: avisa lo que impediría cargar el archivo (DNI mal, sin AFP, CUSPP corto) y parte apellidos de fichas antiguas',
    async correr() {
      const A = require(path.join(RAIZ_SITIO, 'mypecar-afpnet.js'));
      const r = A.generar({ periodo: '2026-12', trabajadores: [
        { nombres: 'Ana', apellidos: 'Perez Lopez', tipoDoc: 'DNI', numDoc: '1234', cuspp: '12345', afp: '', remuneracion: 1000 },
        { nombres: 'Luis', apellidos: 'Rojas Diaz', tipoDoc: 'DNI', numDoc: '12345678', cuspp: '123456ABCDE1', afp: 'prima', remuneracion: 1000 }
      ] });
      const graves = r.avisos.filter(x => x.grave).map(x => x.texto).join(' | ');
      afirmar(/DNI debe tener 8/.test(graves) && /AFP válida/.test(graves) && /12 caracteres/.test(graves), 'Faltan avisos graves: ' + graves);
      const l = r.archivo.contenido.split('\r\n').filter(Boolean);
      afirmar(l[1].slice(38, 58) === 'ROJAS'.padEnd(20) && l[1].slice(58, 78) === 'DIAZ'.padEnd(20) && l[1].slice(139) === 'RI', 'Ficha antigua: no separó paterno y materno o código de Prima: ' + l[1].slice(38));
    }
  },
  {
    nombre: 'AFPnet: desde 05 Personal solo salen los afiliados a AFP, con los datos de la ficha y la base real de la planilla',
    limite: 120,
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage();
        await abrirModulo(page, base, PERSONAL, { empresaEsperada: 'ALFA PRUEBA' });
        await page.waitForFunction(() => typeof config !== 'undefined' && !!config.periodoActivo && Array.isArray(trabajadores), null, { timeout: 15000 });
        await page.waitForTimeout(3000);
        await page.evaluate(async () => {
          const per = config.periodoActivo;
          if (!periodsData[per]) periodsData[per] = { planilla: [], planillaRxH: [] };
          const comun = { fechaNacimiento: '1990-01-01', cargo: 'Cajera', fechaIngreso: per.slice(0, 4) + '-01-01', sueldoBasico: 1500, tieneHijos: false, regimenLaboral: 'general', seguroSis: false, estado: 'activo', fechaCese: null };
          trabajadores.push({ ...comun, id: 9001, nombres: 'ANA', apellidos: 'PEREZ LOPEZ', apellidoPaterno: 'PEREZ', apellidoMaterno: 'LOPEZ', dni: '12345678', cuspp: '123456ABCDE1', sistemaPension: 'AFP', afp: 'integra', afpEsquema: 'mixta' });
          trabajadores.push({ ...comun, id: 9002, nombres: 'LUIS', apellidos: 'ROJAS', dni: '87654321', sistemaPension: 'ONP', afp: '', afpEsquema: '' });
          await persistAll();
        });
        await page.evaluate(() => { abrirPlanillaAfpnet(); });
        await page.waitForSelector('#mps-afpnet [data-descargar]', { timeout: 10000 });
        const texto = (await page.textContent('#mps-afpnet')).replace(/\s+/g, ' ');
        afirmar(/PEREZ LOPEZ ANA/.test(texto) && !/ROJAS/.test(texto), 'La ventana debe mostrar solo a la afiliada a AFP: ' + texto.slice(0, 400));
        const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#mps-afpnet [data-descargar]')]);
        const contenido = require('fs').readFileSync(await descarga.path(), 'utf8');
        afirmar(/^AFPnet_.*_\d{6}\.txt$/.test(descarga.suggestedFilename()), 'Nombre de descarga: ' + descarga.suggestedFilename());
        const lineas = contenido.split('\r\n').filter(Boolean);
        afirmar(lineas.length === 1 && lineas[0].length === 141, 'Debía ser una sola línea de 141 caracteres: ' + JSON.stringify(contenido));
        afirmar(lineas[0].slice(5, 17) === '123456ABCDE1' && lineas[0].slice(139) === 'IN', 'CUSPP o AFP no salieron de la ficha: ' + lineas[0]);
        afirmar(Number(lineas[0].slice(102, 111)) > 0, 'La remuneración asegurable salió en cero: ' + lineas[0].slice(102, 111));
        sinErrores(errores, 'la planilla AFPnet');
      } finally { await ctx.close(); }
    }
  }
];
