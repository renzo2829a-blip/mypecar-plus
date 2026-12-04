'use strict';
// H-04: archivos de importación para el PDT PLAME (estructuras 14 .jor, 18 .rem y 20 .4ta del Anexo 3).
const path = require('path');
const { nuevoContexto, abrirModulo, RAIZ_SITIO } = require('../entorno');
const { afirmar, sinErrores } = require('./comun');
const PERSONAL = '108 05 Personal Mypecar Plus.html';

module.exports = [
  {
    nombre: 'PLAME: el generador arma .rem, .jor y .4ta con la forma oficial (separador |, fechas dd/mm/aaaa, 2 decimales)',
    async correr() {
      const P = require(path.join(RAIZ_SITIO, 'mypecar-plame.js'));
      const r = P.generar({
        ruc: '20999999901', periodo: '2026-12', codigos: { bonificaciones: '0307' },
        trabajadores: [{ nombre: 'ANA PEREZ', tipoDoc: 'DNI', numDoc: '12345678', dias: 30, horasExtra25: 2.5, horasExtra35: 0,
          montos: { sueldo: 1500, asignacionFamiliar: 113, horasExtra25: 19.53, bonificaciones: 100, afpAporte: 173.25, afpPrima: 23.91, afpComision: 0, rentaQuinta: 0, prestamos: 50, otrosDescuentos: 25, essalud: 155.93 } }],
        recibos: [
          { nombre: 'LUIS ROJAS', ruc: '10456789012', numeroRecibo: 'E001-0000123', monto: 2000, fechaEmision: '2026-12-10', fechaPago: '2026-12-15', retencion4ta: 160 },
          { nombre: 'SIN RUC', ruc: '', numeroRecibo: 'E001-9', monto: 100, fechaEmision: '2026-12-01' }
        ]
      });
      const rem = r.archivos.find(a => a.extension === 'rem'), jor = r.archivos.find(a => a.extension === 'jor'), cuarta = r.archivos.find(a => a.extension === '4ta');
      afirmar(rem && rem.nombre === '060120261220999999901.rem', 'Nombre del .rem incorrecto: ' + (rem && rem.nombre));
      afirmar(jor && jor.nombre === '060120261220999999901.jor' && cuarta && cuarta.nombre === '060120261220999999901.4ta', 'Nombres de .jor/.4ta incorrectos');
      const lr = rem.contenido.split('\r\n').filter(Boolean);
      afirmar(lr.includes('01|12345678|0121|1500.00|1500.00|'), 'Falta la línea del sueldo básico: ' + lr.join(' / '));
      afirmar(lr.includes('01|12345678|0201|113.00|113.00|'), 'Falta la asignación familiar');
      afirmar(lr.includes('01|12345678|0307|100.00|100.00|'), 'No se respetó el código personalizado de bonificaciones');
      afirmar(lr.includes('01|12345678|0706|75.00|75.00|'), 'Préstamos y otros descuentos (mismo código 0706) debían sumarse en una línea');
      afirmar(lr.includes('01|12345678|0608|173.25|173.25|') && lr.includes('01|12345678|0804|155.93|155.93|'), 'Faltan AFP o EsSalud');
      afirmar(!lr.some(l => /\|0601\||\|0605\|/.test(l)), 'No deben ir conceptos en cero (comisión AFP 0, renta quinta 0)');
      afirmar(jor.contenido === '01|12345678|240|0|2|30|\r\n', 'Jornada incorrecta: ' + JSON.stringify(jor.contenido));
      afirmar(cuarta.contenido === '06|10456789012|R|E001|123|2000.00|10/12/2026|15/12/2026|1|3|\r\n', 'Línea .4ta incorrecta: ' + JSON.stringify(cuarta.contenido));
      afirmar(r.avisos.some(a => a.grave && /SIN RUC/.test(a.texto)), 'Un recibo sin RUC debía avisarse y quedar fuera');
    }
  },
  {
    nombre: 'PLAME: desde 05 Personal se generan y descargan los archivos del periodo con la planilla real',
    limite: 120,
    async correr({ navegador, base }) {
      const { ctx, errores } = await nuevoContexto(navegador, base);
      try {
        const page = await ctx.newPage();
        await abrirModulo(page, base, PERSONAL, { empresaEsperada: 'ALFA PRUEBA' });
        await page.waitForFunction(() => typeof config !== 'undefined' && !!config.periodoActivo && Array.isArray(trabajadores), null, { timeout: 15000 });
        await page.waitForTimeout(3000); // el módulo se pone solo en el mes actual al abrir
        await page.evaluate(async () => {
          const per = config.periodoActivo;
          if (!periodsData[per]) periodsData[per] = { planilla: [], planillaRxH: [] };
          trabajadores.push({ id: 9001, nombres: 'ANA', apellidos: 'PEREZ LOPEZ', dni: '12345678', fechaNacimiento: '1990-01-01', cargo: 'Cajera',
            fechaIngreso: per.slice(0, 4) + '-01-01', sueldoBasico: 1500, tieneHijos: true, regimenLaboral: 'general', seguroSis: false,
            sistemaPension: 'ONP', afp: '', afpEsquema: '', estado: 'activo', fechaCese: null });
          locadores.push({ id: 9101, nombres: 'LUIS', apellidos: 'ROJAS', tipoDocumento: 'DNI', numeroDocumento: '45678901', ruc: '10456789012', estado: 'activo', exoneracionRetencion: false });
          rxhDePeriodo(per).push({ id: 'rxh_prueba', locadorId: 9101, numeroRecibo: 'E001-45', fechaEmision: per + '-10', descripcion: 'Servicio', honorarioBruto: 2000, adelantos: 0, otrosDescuentos: 0, retencionManual: null });
          await persistAll();
        });
        await page.evaluate(() => { abrirArchivosPlame(); });
        await page.waitForSelector('#mps-plame [data-descargar]', { timeout: 10000 });
        const texto = (await page.textContent('#mps-plame')).replace(/\s+/g, ' ');
        afirmar(/ANA PEREZ LOPEZ/.test(texto) && /ROJAS/.test(texto), 'La ventana no muestra al trabajador o al locador: ' + texto.slice(0, 400));
        const nombres = await page.$$eval('#mps-plame [data-descargar]', els => els.map(e => e.textContent));
        afirmar(nombres.some(n => /\.rem/.test(n)) && nombres.some(n => /\.jor/.test(n)) && nombres.some(n => /\.4ta/.test(n)), 'Faltan archivos: ' + nombres.join(' | '));
        const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#mps-plame [data-descargar="0"]')]);
        const ruta = await descarga.path();
        const contenido = require('fs').readFileSync(ruta, 'utf8');
        afirmar(/^0601\d{6}20999999901\.rem$/.test(descarga.suggestedFilename()), 'Nombre de descarga incorrecto: ' + descarga.suggestedFilename());
        afirmar(contenido.includes('01|12345678|0121|1500.00|1500.00|') && contenido.includes('|0607|'), 'El .rem descargado no trae sueldo u ONP: ' + contenido);
        sinErrores(errores, 'los archivos PLAME');
      } finally { await ctx.close(); }
    }
  }
];
