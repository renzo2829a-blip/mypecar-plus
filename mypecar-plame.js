/* MYPECAR PLUS — Archivos de importación para la PLAME (PDT 601) — 2026-12-04
 *
 * Genera, a partir de la planilla y de los recibos por honorarios de 05 Personal, los archivos de texto
 * que el PDT PLAME (Formulario Virtual 0601) acepta con «Importar»:
 *
 *   0601AAAAMM<RUC>.rem  Estructura 18 · Trabajador: detalle de ingresos, tributos y descuentos
 *                        tipo doc | n.° doc | código de concepto | monto devengado | monto pagado/descontado |
 *   0601AAAAMM<RUC>.jor  Estructura 14 · Trabajador: datos de la jornada laboral
 *                        tipo doc | n.° doc | horas ordinarias | minutos ordinarios | horas sobretiempo | minutos sobretiempo |
 *   0601AAAAMM<RUC>.4ta  Estructura 20 · Prestador de servicios con rentas de cuarta categoría: detalle de comprobantes
 *                        tipo doc | n.° doc | tipo comprobante | serie | número | monto total | fecha emisión |
 *                        fecha pago | retención 4ta (1/0) | retención régimen pensionario (1 ONP / 2 SPP / 3 no aplica) |
 *
 * Reglas de forma (Anexo 3 de la Planilla Electrónica, R.M. 121-2011-TR y modificatorias, R.S. 028-2018/SUNAT):
 * campos separados por «|», fechas dd/mm/aaaa, montos con punto decimal (7,2 en .rem; 12,2 en .4ta).
 *
 * IMPORTANTE: los códigos de concepto (Tabla 22) vienen con valores por defecto y la empresa puede cambiarlos
 * en 05 Personal → Ajustes. Antes de la primera declaración real, se debe importar en el PDT y revisar.
 * Este archivo solo arma texto: no guarda, no envía ni cambia datos.
 */
(function (raiz) {
  'use strict';

  // Códigos por defecto (Tabla 22 de la PLAME). "verificar": confirmar en el PDT antes de declarar.
  var CONCEPTOS = {
    sueldo: { codigo: '0121', nombre: 'Remuneración o jornal básico' },
    asignacionFamiliar: { codigo: '0201', nombre: 'Asignación familiar' },
    horasExtra25: { codigo: '0105', nombre: 'Trabajo en sobretiempo (horas extras) 25%' },
    horasExtra35: { codigo: '0106', nombre: 'Trabajo en sobretiempo (horas extras) 35%' },
    bonificaciones: { codigo: '0306', nombre: 'Bonificaciones (verificar código según el tipo de bonificación)', verificar: true },
    otrosIngresos: { codigo: '1000', nombre: 'Otros ingresos (verificar código)', verificar: true },
    gratificacion: { codigo: '0406', nombre: 'Gratificaciones de Fiestas Patrias y Navidad – Ley 29351' },
    bonifExtraordinaria: { codigo: '0312', nombre: 'Bonificación extraordinaria temporal – Ley 29351' },
    adelantos: { codigo: '0701', nombre: 'Adelanto' },
    tardanzas: { codigo: '0704', nombre: 'Tardanzas' },
    prestamos: { codigo: '0706', nombre: 'Otros descuentos no deducibles de la base imponible (préstamos)' },
    otrosDescuentos: { codigo: '0706', nombre: 'Otros descuentos no deducibles de la base imponible' },
    afpComision: { codigo: '0601', nombre: 'Comisión AFP porcentual' },
    afpPrima: { codigo: '0606', nombre: 'Prima de seguro AFP' },
    afpAporte: { codigo: '0608', nombre: 'SPP – Aportación obligatoria' },
    onp: { codigo: '0607', nombre: 'Sistema Nacional de Pensiones – D.L. 19990' },
    rentaQuinta: { codigo: '0605', nombre: 'Renta quinta categoría – retenciones' },
    essalud: { codigo: '0804', nombre: 'ESSALUD – seguro regular – trabajador (aporte del empleador)' }
  };

  var TIPO_DOC = { DNI: '01', '01': '01', CE: '04', 'CARNE': '04', '04': '04', RUC: '06', '06': '06', PAS: '07', PASAPORTE: '07', '07': '07' };

  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function monto(n) { return r2(n).toFixed(2); }
  function fechaPe(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function linea(campos) { return campos.join('|') + '|'; }
  function soloDigitos(t) { return String(t == null ? '' : t).replace(/\D/g, ''); }

  function codigosEfectivos(personalizados) {
    var out = {};
    Object.keys(CONCEPTOS).forEach(function (k) {
      var c = personalizados && personalizados[k];
      out[k] = { codigo: (c && /^\d{4}$/.test(String(c).trim())) ? String(c).trim() : CONCEPTOS[k].codigo, nombre: CONCEPTOS[k].nombre, verificar: !!CONCEPTOS[k].verificar && !(c && String(c).trim()) };
    });
    return out;
  }

  /**
   * datos = {
   *   ruc: '20123456789', periodo: '2026-12', codigos: { ...personalizados },
   *   trabajadores: [{ nombre, tipoDoc: 'DNI', numDoc, dias, horasExtra25, horasExtra35, montos: { sueldo, asignacionFamiliar, ... } }],
   *   recibos: [{ nombre, ruc, numeroRecibo: 'E001-25', monto, fechaEmision, fechaPago, retencion4ta, regimenPension: '3' }]
   * }
   * Devuelve { archivos: [{ nombre, extension, contenido, filas }], detalle: [...], avisos: [...] }
   */
  function generar(datos) {
    var avisos = [], detalle = [];
    var ruc = soloDigitos(datos.ruc);
    var per = String(datos.periodo || '');
    if (!/^\d{11}$/.test(ruc)) avisos.push({ grave: true, texto: 'El RUC de la empresa no tiene 11 dígitos. Complétalo en Ajustes: el PDT exige el RUC en el nombre de los archivos.' });
    if (!/^\d{4}-\d{2}$/.test(per)) avisos.push({ grave: true, texto: 'No hay un periodo válido.' });
    var base = '0601' + per.replace('-', '') + ruc;
    var cod = codigosEfectivos(datos.codigos);
    var rem = [], jor = [], cuarta = [];

    (datos.trabajadores || []).forEach(function (t) {
      var tipo = TIPO_DOC[String(t.tipoDoc || 'DNI').toUpperCase()] || '01';
      var num = String(t.numDoc || '').trim();
      if (!num) { avisos.push({ grave: true, texto: t.nombre + ': no tiene número de documento. No se incluye en los archivos.' }); return; }
      if (tipo === '01' && !/^\d{8}$/.test(num)) avisos.push({ grave: true, texto: t.nombre + ': el DNI "' + num + '" no tiene 8 dígitos.' });
      var m = t.montos || {};
      // Conceptos que comparten código (préstamos y otros descuentos) se suman en una sola línea.
      var porCodigo = {}, orden = [];
      Object.keys(CONCEPTOS).forEach(function (k) {
        var v = r2(m[k]);
        if (!v) return;
        var c = cod[k].codigo;
        if (!porCodigo[c]) { porCodigo[c] = { codigo: c, nombre: cod[k].nombre, monto: 0, verificar: cod[k].verificar }; orden.push(c); }
        porCodigo[c].monto = r2(porCodigo[c].monto + v);
      });
      orden.forEach(function (c) {
        var x = porCodigo[c];
        if (Math.abs(x.monto) > 9999999.99) avisos.push({ grave: true, texto: t.nombre + ': el monto del concepto ' + c + ' supera el tamaño que acepta el PDT (7 enteros).' });
        // Devengado y pagado van con el mismo monto: la planilla registra lo pagado en el mes. Para los códigos
        // 0703, 0706, 0707, 0603, 0611 y 0809 el PDT toma solo la segunda columna (Anexo 3, estructura 18), así que repetirlo no cambia nada.
        rem.push(linea([tipo, num, c, monto(x.monto), monto(x.monto)]));
        detalle.push({ archivo: 'rem', persona: t.nombre, documento: num, codigo: c, concepto: x.nombre, monto: x.monto, verificar: x.verificar });
      });
      var dias = Math.max(0, Math.min(31, Math.round(Number(t.dias) || 0)));
      var hOrd = dias * 8;
      var ext = Math.max(0, (Number(t.horasExtra25) || 0) + (Number(t.horasExtra35) || 0));
      var hExt = Math.floor(ext), mExt = Math.round((ext - hExt) * 60);
      if (mExt === 60) { hExt++; mExt = 0; }
      jor.push(linea([tipo, num, String(hOrd), '0', String(hExt), String(mExt)]));
      detalle.push({ archivo: 'jor', persona: t.nombre, documento: num, codigo: '', concepto: dias + ' días × 8 h' + (ext ? ' + ' + ext + ' h extras' : ''), monto: null });
    });

    (datos.recibos || []).forEach(function (r) {
      var rucP = soloDigitos(r.ruc);
      var nombre = r.nombre || ('RUC ' + rucP);
      if (!/^\d{11}$/.test(rucP)) { avisos.push({ grave: true, texto: nombre + ': el recibo ' + (r.numeroRecibo || '') + ' no tiene un RUC de 11 dígitos. No se incluye en el archivo .4ta.' }); return; }
      var partes = String(r.numeroRecibo || '').trim().split('-');
      var serie = partes.length > 1 ? partes[0].trim().toUpperCase() : '';
      var numero = (partes.length > 1 ? partes.slice(1).join('-') : partes[0]).trim().replace(/^0+(?=\d)/, '');
      if (!serie || !/^[A-Z0-9]{1,4}$/.test(serie)) avisos.push({ grave: true, texto: nombre + ': el recibo "' + (r.numeroRecibo || '') + '" no tiene una serie válida (formato esperado E001-123).' });
      if (!/^\d{1,8}$/.test(numero)) avisos.push({ grave: true, texto: nombre + ': el número del recibo "' + (r.numeroRecibo || '') + '" no es válido (máximo 8 dígitos).' });
      var fe = fechaPe(r.fechaEmision), fp = fechaPe(r.fechaPago || r.fechaEmision);
      if (!fe) avisos.push({ grave: true, texto: nombre + ': el recibo ' + (r.numeroRecibo || '') + ' no tiene fecha de emisión.' });
      if (!r.fechaPago) avisos.push({ grave: false, texto: nombre + ': el recibo ' + (r.numeroRecibo || '') + ' no tiene fecha de pago; se usó la fecha de emisión. Corrígela en el PDT si se pagó otro día.' });
      var ret = r2(r.retencion4ta) > 0 ? '1' : '0';
      var reg = /^[123]$/.test(String(r.regimenPension || '')) ? String(r.regimenPension) : '3';
      cuarta.push(linea(['06', rucP, 'R', serie, numero, monto(r.monto), fe, fp, ret, reg]));
      detalle.push({ archivo: '4ta', persona: nombre, documento: rucP, codigo: 'R', concepto: 'Recibo ' + serie + '-' + numero + (ret === '1' ? ' (con retención)' : ''), monto: r2(r.monto) });
    });

    var archivos = [];
    var fin = '\r\n';
    if (rem.length) archivos.push({ nombre: base + '.rem', extension: 'rem', descripcion: 'Ingresos, tributos y descuentos de los trabajadores', contenido: rem.join(fin) + fin, filas: rem.length });
    if (jor.length) archivos.push({ nombre: base + '.jor', extension: 'jor', descripcion: 'Jornada laboral de los trabajadores', contenido: jor.join(fin) + fin, filas: jor.length });
    if (cuarta.length) archivos.push({ nombre: base + '.4ta', extension: '4ta', descripcion: 'Recibos por honorarios (cuarta categoría)', contenido: cuarta.join(fin) + fin, filas: cuarta.length });
    if (detalle.some(function (d) { return d.verificar; })) avisos.push({ grave: false, texto: 'Hay conceptos con código por confirmar (bonificaciones u otros ingresos). Revisa el código en Ajustes → Códigos PLAME antes de declarar.' });
    return { archivos: archivos, detalle: detalle, avisos: avisos };
  }

  // ---------------------------------------------------------------- ventana en 05 Personal
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function descargar(nombre, texto) {
    var b = new Blob([texto], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  // opciones.guardarCodigos(obj): guarda los códigos que la empresa cambie (05 los guarda en su configuración).
  function abrir(datos, etiquetaPeriodo, opciones) {
    opciones = opciones || {};
    var r = generar(datos);
    var viejo = document.getElementById('mps-plame'); if (viejo) viejo.remove();
    var fondo = document.createElement('div');
    fondo.id = 'mps-plame';
    fondo.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.55);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto';
    var graves = r.avisos.filter(function (a) { return a.grave; });
    var html = '<div role="dialog" aria-modal="true" aria-labelledby="mps-plame-tit" style="background:#fff;max-width:900px;width:100%;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:Manrope,Inter,system-ui,sans-serif;color:#0f172a">' +
      '<div style="padding:18px 22px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;gap:12px;align-items:flex-start">' +
      '<div><h2 id="mps-plame-tit" style="font-size:18px;font-weight:800;margin:0">Archivos para la PLAME (PDT 601) · ' + esc(etiquetaPeriodo || datos.periodo) + '</h2>' +
      '<p style="font-size:13px;color:#64748b;margin:4px 0 0">En el PDT PLAME, entra a la declaración del periodo y usa «Importar» para cada archivo. Los trabajadores deben estar de alta en el T-Registro.</p></div>' +
      '<button type="button" data-cerrar style="border:0;background:#f1f5f9;border-radius:10px;padding:8px 12px;font:700 13px inherit;cursor:pointer">Cerrar</button></div>' +
      '<div style="padding:16px 22px">';
    if (r.avisos.length) {
      html += '<div style="border-radius:12px;padding:10px 14px;margin-bottom:14px;background:' + (graves.length ? '#fef2f2;border:1px solid #fecaca' : '#fffbeb;border:1px solid #fde68a') + '">' +
        '<b style="font-size:13px">' + (graves.length ? 'Corrige esto antes de importar:' : 'Revisa antes de declarar:') + '</b><ul style="margin:6px 0 0 18px;font-size:13px;line-height:1.5">' +
        r.avisos.map(function (a) { return '<li>' + (a.grave ? '⛔ ' : '⚠ ') + esc(a.texto) + '</li>'; }).join('') + '</ul></div>';
    }
    if (!r.archivos.length) html += '<p style="font-size:14px">No hay planilla ni recibos por honorarios en este periodo.</p>';
    else {
      html += '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">' + r.archivos.map(function (f, i) {
        return '<button type="button" data-descargar="' + i + '" style="border:1px solid #0f766e;background:#effaf8;color:#0f766e;border-radius:10px;padding:9px 14px;font:700 13px inherit;cursor:pointer;text-align:left">⬇ ' + esc(f.nombre) + '<br><span style="font-weight:500;color:#475569;font-size:12px">' + esc(f.descripcion) + ' · ' + f.filas + ' línea' + (f.filas === 1 ? '' : 's') + '</span></button>';
      }).join('') + '</div>';
      html += '<div style="overflow:auto;max-height:46vh;border:1px solid #e2e8f0;border-radius:12px"><table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="background:#f8fafc;text-align:left">' +
        '<th style="padding:8px">Archivo</th><th style="padding:8px">Persona</th><th style="padding:8px">Documento</th><th style="padding:8px">Código</th><th style="padding:8px">Concepto</th><th style="padding:8px;text-align:right">Monto S/</th></tr></thead><tbody>' +
        r.detalle.map(function (d) {
          return '<tr style="border-top:1px solid #f1f5f9' + (d.verificar ? ';background:#fffbeb' : '') + '"><td style="padding:6px 8px">.' + d.archivo + '</td><td style="padding:6px 8px">' + esc(d.persona) + '</td><td style="padding:6px 8px;font-family:monospace">' + esc(d.documento) + '</td><td style="padding:6px 8px;font-family:monospace">' + esc(d.codigo) + (d.verificar ? ' ⚠' : '') + '</td><td style="padding:6px 8px">' + esc(d.concepto) + '</td><td style="padding:6px 8px;text-align:right;font-variant-numeric:tabular-nums">' + (d.monto == null ? '' : monto(d.monto)) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    var cod = codigosEfectivos(datos.codigos);
    html += '<details style="margin-top:14px;border:1px solid #e2e8f0;border-radius:12px;padding:10px 14px"><summary style="cursor:pointer;font-weight:700;font-size:13px">Códigos de concepto (Tabla 22) que usa esta empresa</summary>' +
      '<p style="font-size:12px;color:#64748b;margin:8px 0">Cámbialos solo si tu contador indica otro código. Se guardan para esta empresa.</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px 14px">' +
      Object.keys(CONCEPTOS).map(function (k) {
        return '<label style="display:flex;gap:8px;align-items:center;font-size:12.5px"><input data-cod="' + k + '" value="' + esc(cod[k].codigo) + '" maxlength="4" inputmode="numeric" style="width:58px;border:1px solid #cbd5e1;border-radius:6px;padding:4px 6px;font-family:monospace"' + (opciones.guardarCodigos ? '' : ' disabled') + '><span>' + esc(CONCEPTOS[k].nombre) + '</span></label>';
      }).join('') + '</div>' +
      (opciones.guardarCodigos ? '<button type="button" data-guardar-codigos style="margin-top:10px;border:0;background:#0f766e;color:#fff;border-radius:9px;padding:8px 14px;font:700 13px inherit;cursor:pointer">Guardar códigos y volver a generar</button>' : '') +
      '</details>';
    html += '<p style="font-size:12px;color:#64748b;margin:12px 0 0;line-height:1.5">EsSalud, ONP y la retención de quinta se incluyen con los montos que calculó MYPECAR; el PDT los vuelve a calcular y te avisa si hay diferencias. La primera vez, compara el resultado del PDT con la planilla antes de presentar.</p>' +
      '</div></div>';
    fondo.innerHTML = html;
    document.body.appendChild(fondo);
    fondo.addEventListener('click', function (ev) {
      var d = ev.target.closest('[data-descargar]');
      if (d) { var f = r.archivos[+d.getAttribute('data-descargar')]; descargar(f.nombre, f.contenido); return; }
      if (ev.target.closest('[data-guardar-codigos]') && opciones.guardarCodigos) {
        var nuevos = {}, malo = null;
        fondo.querySelectorAll('[data-cod]').forEach(function (inp) {
          var v = inp.value.trim();
          if (!/^\d{4}$/.test(v)) malo = CONCEPTOS[inp.getAttribute('data-cod')].nombre;
          if (v !== CONCEPTOS[inp.getAttribute('data-cod')].codigo) nuevos[inp.getAttribute('data-cod')] = v;
        });
        if (malo) { (window.mpsAlerta || window.alert.bind(window))('Cada código debe tener 4 dígitos. Revisa: ' + malo + '.'); return; }
        Promise.resolve(opciones.guardarCodigos(nuevos)).then(function () { datos.codigos = nuevos; abrir(datos, etiquetaPeriodo, opciones); });
        return;
      }
      if (ev.target.closest('[data-cerrar]') || ev.target === fondo) fondo.remove();
    });
    document.addEventListener('keydown', function esc2(ev) { if (ev.key === 'Escape' && document.getElementById('mps-plame')) { fondo.remove(); document.removeEventListener('keydown', esc2); } });
    return r;
  }

  var api = { CONCEPTOS: CONCEPTOS, generar: generar, abrir: abrir, codigosEfectivos: codigosEfectivos };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.MypecarPlame = api;
})(typeof window !== 'undefined' ? window : this);
