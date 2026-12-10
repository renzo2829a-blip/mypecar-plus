/* MYPECAR PLUS — Planilla para AFPnet (declaración y pago de aportes al SPP) — 2026-12-09
 *
 * Arma el archivo de texto de ancho fijo que AFPnet recibe con «Cargar archivo» (formato de la
 * «Guía rápida para empleadores» de AFPnet). Una línea por trabajador afiliado a una AFP:
 *
 *   ítem  campo                                 posición  largo  formato
 *    1    Número de secuencia                    1-5       5      9(5)
 *    2    CUSPP                                  6-17      12     A(12)
 *    3    Tipo de documento                      18        1      0 DNI · 1 CE · 4 pasaporte
 *    4    Número de documento                    19-38     20     A(20)
 *    5    Apellido paterno                       39-58     20     A(20)
 *    6    Apellido materno                       59-78     20     A(20)
 *    7    Nombres                                79-98     20     A(20)
 *    8    Relación laboral vigente (S/N)         99        1
 *    9    Inicia la relación laboral (S/N)       100       1
 *   10    Termina la relación laboral (S/N)      101       1
 *   11    Excepción de aportar                   102       1      blanco = corresponde aportar
 *   12    Remuneración asegurable                103-111   9      9(7).9(2) sin punto: 600.20 → 000060020
 *   13    Aporte voluntario con fin previsional  112-120   9      ídem
 *   14    Aporte voluntario sin fin previsional  121-129   9      ídem
 *   15    Aporte voluntario del empleador        130-138   9      ídem
 *   16    Tipo de trabajo                        139       1      N normal
 *   17    AFP                                    140-141   2      HA Hábitat · IN Integra · PR Profuturo · RI Prima
 *
 * Este archivo solo arma texto: no guarda, no envía ni cambia datos. Antes de la primera declaración
 * real conviene cargarlo en AFPnet y revisar lo que el sistema observe.
 */
(function (raiz) {
  'use strict';

  var TIPO_DOC = { DNI: '0', '01': '0', CE: '1', '04': '1', PAS: '4', '07': '4' };
  var CODIGO_AFP = { integra: 'IN', prima: 'RI', profuturo: 'PR', habitat: 'HA' };

  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  // Texto en MAYÚSCULAS, sin tildes ni Ñ (el archivo va en ASCII para que AFPnet no lo desordene).
  function texto(t, largo) {
    var s = String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim();
    return s.slice(0, largo);
  }
  function izq(t, largo) { t = String(t); while (t.length < largo) t += ' '; return t.slice(0, largo); }
  function ceros(n, largo) { var s = String(Math.max(0, Math.round(n))); while (s.length < largo) s = '0' + s; return s.slice(-largo); }
  // 9(7).9(2) sin punto: centavos con 9 dígitos.
  function montoTexto(n) { return ceros(r2(n) * 100, 9); }
  function sn(v) { return v ? 'S' : 'N'; }

  /**
   * datos = { ruc, periodo: '2026-12', trabajadores: [{
   *   nombres, apellidoPaterno, apellidoMaterno, apellidos, tipoDoc: 'DNI'|'CE'|'PAS', numDoc, cuspp, afp: 'integra',
   *   vigente, inicia, cesa, excepcion: '', remuneracion, voluntarioPrevisional, voluntarioSinFin, voluntarioEmpleador }] }
   * Devuelve { archivo: { nombre, contenido, filas }, detalle: [...], avisos: [...] }
   */
  function generar(datos) {
    var avisos = [], detalle = [], lineas = [];
    var per = String(datos.periodo || '');
    if (!/^\d{4}-\d{2}$/.test(per)) avisos.push({ grave: true, texto: 'No hay un periodo válido.' });
    var ruc = String(datos.ruc || '').replace(/\D/g, '');
    if (!/^\d{11}$/.test(ruc)) avisos.push({ grave: false, texto: 'El RUC de la empresa no tiene 11 dígitos; el archivo se genera igual, pero sin RUC en el nombre.' });
    var n = 0;
    (datos.trabajadores || []).forEach(function (t) {
      var nombre = ((t.apellidoPaterno || '') + ' ' + (t.apellidoMaterno || '') + ' ' + (t.nombres || '')).trim() || t.nombre || 'Trabajador';
      var codAfp = CODIGO_AFP[String(t.afp || '').toLowerCase()] || '';
      var td = TIPO_DOC[String(t.tipoDoc || 'DNI').toUpperCase()];
      var doc = String(t.numDoc || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      var cuspp = String(t.cuspp || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      var pat = texto(t.apellidoPaterno, 20), mat = texto(t.apellidoMaterno, 20), nom = texto(t.nombres, 20);
      if (!pat && t.apellidos) { // ficha antigua: «Apellidos» en un solo campo → se parte en dos
        var p = texto(t.apellidos, 60).split(' ');
        pat = p.shift() || ''; mat = p.join(' ').slice(0, 20);
        avisos.push({ grave: false, texto: nombre + ': solo tiene «Apellidos» en un campo; se separó el paterno del materno por la primera palabra. Complétalo en la ficha para evitar observaciones.' });
      }
      var graveTrab = false;
      if (td === undefined) { avisos.push({ grave: true, texto: nombre + ': el tipo de documento no se puede declarar en AFPnet.' }); graveTrab = true; td = '0'; }
      if (!doc) { avisos.push({ grave: true, texto: nombre + ': falta el número de documento.' }); graveTrab = true; }
      else if (td === '0' && !/^\d{8}$/.test(doc)) { avisos.push({ grave: true, texto: nombre + ': el DNI debe tener 8 dígitos.' }); graveTrab = true; }
      if (!codAfp) { avisos.push({ grave: true, texto: nombre + ': no tiene una AFP válida en su ficha (Integra, Prima, Profuturo o Hábitat).' }); graveTrab = true; }
      if (!cuspp) avisos.push({ grave: false, texto: nombre + ': no tiene CUSPP en la ficha. AFPnet puede ubicarlo por documento, pero conviene completarlo.' });
      else if (cuspp.length !== 12) avisos.push({ grave: true, texto: nombre + ': el CUSPP debe tener 12 caracteres.' });
      if (!pat || !nom) { avisos.push({ grave: true, texto: nombre + ': faltan el apellido paterno o los nombres.' }); graveTrab = true; }
      if (!(Number(t.remuneracion) > 0) && t.vigente !== false) avisos.push({ grave: false, texto: nombre + ': remuneración asegurable en cero este mes (si no hubo pago, AFPnet pide declarar la excepción de aportar).' });
      var exc = String(t.excepcion || '').toUpperCase().slice(0, 1);
      if (exc && 'LUJIPO'.indexOf(exc) < 0) { avisos.push({ grave: true, texto: nombre + ': excepción de aportar «' + exc + '» no válida (L, U, J, I, P u O).' }); exc = ''; graveTrab = true; }
      n++;
      var linea = ceros(n, 5) + izq(cuspp, 12) + td + izq(doc, 20) + izq(pat, 20) + izq(mat, 20) + izq(nom, 20) +
        sn(t.vigente !== false) + sn(!!t.inicia) + sn(!!t.cesa) + (exc || ' ') +
        montoTexto(t.remuneracion) + montoTexto(t.voluntarioPrevisional) + montoTexto(t.voluntarioSinFin) + montoTexto(t.voluntarioEmpleador) +
        'N' + izq(codAfp, 2);
      lineas.push(linea);
      detalle.push({ secuencia: n, nombre: nombre, afp: codAfp, remuneracion: r2(t.remuneracion), cuspp: cuspp, observado: graveTrab });
    });
    if (!lineas.length) avisos.push({ grave: false, texto: 'No hay trabajadores afiliados a una AFP en este periodo.' });
    var nombreArchivo = 'AFPnet' + (ruc.length === 11 ? '_' + ruc : '') + '_' + per.replace('-', '') + '.txt';
    return { archivo: { nombre: nombreArchivo, contenido: lineas.join('\r\n') + (lineas.length ? '\r\n' : ''), filas: lineas.length }, detalle: detalle, avisos: avisos };
  }

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function descargar(nombre, contenido) {
    var b = new Blob([contenido], { type: 'text/plain;charset=us-ascii' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function abrir(datos, etiquetaPeriodo) {
    var r = generar(datos);
    var prev = document.getElementById('mps-afpnet'); if (prev) prev.remove();
    var fondo = document.createElement('div');
    fondo.id = 'mps-afpnet';
    fondo.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto';
    var graves = r.avisos.filter(function (a) { return a.grave; });
    var html = '<div role="dialog" aria-modal="true" aria-labelledby="mps-afpnet-tit" style="background:#fff;max-width:860px;width:100%;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:Manrope,Inter,system-ui,sans-serif;color:#0f172a">' +
      '<div style="padding:18px 22px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;gap:12px"><div><h2 id="mps-afpnet-tit" style="margin:0;font-size:18px">Planilla para AFPnet · ' + esc(etiquetaPeriodo || datos.periodo) + '</h2>' +
      '<p style="margin:4px 0 0;font-size:13px;color:#475569">Archivo de texto para «Declarar y pagar» en AFPnet. Una línea por trabajador afiliado a una AFP.</p></div>' +
      '<button type="button" data-cerrar style="border:0;background:none;font-size:22px;cursor:pointer;color:#64748b" aria-label="Cerrar">×</button></div><div style="padding:18px 22px;max-height:70vh;overflow:auto">';
    if (r.avisos.length) html += '<div style="background:' + (graves.length ? '#fef2f2' : '#fffbeb') + ';border:1px solid ' + (graves.length ? '#fecaca' : '#fde68a') + ';border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:13px"><b>' + (graves.length ? 'Corrige esto antes de cargarlo en AFPnet' : 'Revisa estos puntos') + '</b><ul style="margin:6px 0 0 18px;padding:0">' + r.avisos.map(function (a) { return '<li>' + (a.grave ? '⛔ ' : '⚠ ') + esc(a.texto) + '</li>'; }).join('') + '</ul></div>';
    if (r.archivo.filas) {
      html += '<button type="button" data-descargar style="border:1px solid #0f766e;background:#effaf8;color:#0f766e;border-radius:10px;padding:9px 14px;font:700 13px inherit;cursor:pointer;margin-bottom:14px">⬇ ' + esc(r.archivo.nombre) + '<br><span style="font-weight:500;color:#475569;font-size:12px">' + r.archivo.filas + ' trabajador' + (r.archivo.filas === 1 ? '' : 'es') + '</span></button>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="text-align:left;color:#475569"><th style="padding:4px 6px">N.º</th><th>Trabajador</th><th>AFP</th><th style="text-align:right">Rem. asegurable</th><th>CUSPP</th></tr></thead><tbody>' +
        r.detalle.map(function (d) { return '<tr style="border-top:1px solid #e2e8f0"><td style="padding:4px 6px">' + d.secuencia + '</td><td>' + esc(d.nombre) + (d.observado ? ' ⛔' : '') + '</td><td>' + esc(d.afp) + '</td><td style="text-align:right">' + d.remuneracion.toFixed(2) + '</td><td>' + esc(d.cuspp || '—') + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    html += '<p style="font-size:12px;color:#64748b;margin:14px 0 0">Los aportes voluntarios salen en cero y la excepción de aportar, en blanco (corresponde aportar). Si un trabajador estuvo de licencia sin goce, con subsidio de EsSalud o es pensionista, cámbialo en AFPnet después de cargar el archivo.</p></div></div>';
    fondo.innerHTML = html;
    fondo.addEventListener('click', function (ev) {
      if (ev.target === fondo || ev.target.closest('[data-cerrar]')) { fondo.remove(); return; }
      if (ev.target.closest('[data-descargar]')) descargar(r.archivo.nombre, r.archivo.contenido);
    });
    document.addEventListener('keydown', function esc2(ev) { if (ev.key === 'Escape' && document.getElementById('mps-afpnet')) { fondo.remove(); document.removeEventListener('keydown', esc2); } });
    document.body.appendChild(fondo);
    return r;
  }

  var api = { generar: generar, abrir: abrir };
  raiz.MypecarAfpnet = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
