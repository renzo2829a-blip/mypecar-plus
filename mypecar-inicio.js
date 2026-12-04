/* MYPECAR PLUS — Tablero de inicio (2026-12-03)
 *
 * En la pantalla de Módulos, seis cifras del mes para el dueño: ventas, compras y gastos, IGV
 * estimado, movimiento de caja y bancos, por cobrar y por pagar. Cada cifra lleva a su detalle.
 *
 * - Solo LEE las "fotos" que cada módulo ya publica en la nube para los demás (app_config, claves
 *   snap_reportes). No escribe nada, no cambia datos ni configuración.
 * - Respeta los permisos de la base de datos: si la persona no tiene acceso a un módulo, esa cifra
 *   aparece como "sin acceso".
 * - Si no hay sesión o empresa elegida, no se muestra nada (la pantalla queda como antes).
 */
(function () {
  'use strict';
  if (window.MypecarInicio) return;

  var URL_SB = 'https://byucdwgerwpoqicklycf.supabase.co';
  var CLAVE_SB = 'sb_publishable_hmEycJi0F0OoEn9cE6S_aA_XS60thr8';
  var REF = 'byucdwgerwpoqicklycf';
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  var ARCH = {
    '01': '108 01 Registro de Ventas Mypecar Plus.html', '02': '108 02 Registro de Compras Mypecar Plus.html',
    '03': '108 03 Libro de Caja y Bancos Mypecar Plus.html', '07': '108 07 Reportes Mypecar Plus.html'
  };

  function leerJSON(k) { try { var v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function empresaId() { try { var raw = localStorage.getItem('mypecar_empresa_activa'); if (!raw) return ''; try { return JSON.parse(raw) || ''; } catch (e) { return raw; } } catch (e) { return ''; } }
  function haySesion() { var s = leerJSON('sb-' + REF + '-auth-token'); return !!(s && s.access_token); }
  function hoyLima() { var d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Lima' })); return { per: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), fecha: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), mes: MESES[d.getMonth()], anio: d.getFullYear() }; }
  var num = function (x) { var n = parseFloat(x); return isFinite(n) ? n : 0; };
  var signo = function (doc) { return doc && doc.tipoDoc === '07' ? -1 : 1; };
  function soles(n) { return 'S/ ' + (Math.round(n * 100) / 100).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function enlace(mod, tab) { return encodeURI(ARCH[mod]) + (tab ? '?tab=' + tab : ''); }
  function hace(fecha) {
    var m = Math.round((Date.now() - new Date(fecha).getTime()) / 60000);
    if (!isFinite(m)) return '';
    return m < 2 ? 'hace un momento' : m < 90 ? 'hace ' + m + ' min' : m < 2880 ? 'hace ' + Math.round(m / 60) + ' h' : 'hace ' + Math.round(m / 1440) + ' días';
  }
  var estado = function (v) { return String(v || '').toLowerCase(); };
  var ventaPendiente = function (v) { return v.tipoDoc !== '07' && estado(v.estadoCobro) !== 'cobrado' && estado(v.estadoCobro) !== 'anulado'; };
  var compraPendiente = function (c) { return c.tipoDoc !== '07' && estado(c.estadoPago) !== 'pagado' && estado(c.estadoPago) !== 'anulado'; };
  function lista(foto, clave, per) { var pd = foto && foto.periodsData; var x = pd && pd[per] && pd[per][clave]; return Array.isArray(x) ? x.filter(function (r) { return r && !r.esDemo; }) : []; }
  function todos(foto, clave) { var pd = (foto && foto.periodsData) || {}; var out = []; Object.keys(pd).forEach(function (p) { (pd[p][clave] || []).forEach(function (r) { if (r && !r.esDemo) out.push(r); }); }); return out; }

  // Cálculo de las seis cifras a partir de las fotos (ventas, compras, caja). Puro: sin pantalla.
  function calcular(fotos, hoy) {
    var r = {};
    var fv = fotos.ventas, fc = fotos.compras, fj = fotos.caja;
    if (fv) {
      var V = lista(fv, 'sales', hoy.per), tot = 0, igv = 0;
      V.forEach(function (v) { tot += num(v.total) * signo(v); igv += num(v.igv) * signo(v); });
      r.ventas = { total: tot, igv: igv, n: V.length };
      var pc = 0, venc = 0, n = 0;
      todos(fv, 'sales').filter(ventaPendiente).forEach(function (v) { var m = num(v.montoNetoPendiente != null ? v.montoNetoPendiente : v.total); pc += m; n++; if ((v.fechaVencimiento || v.fechaEmision || '9') < hoy.fecha) venc += m; });
      r.cobrar = { total: pc, vencido: venc, n: n };
    }
    if (fc) {
      var C = lista(fc, 'purchases', hoy.per), totc = 0, igvc = 0;
      C.forEach(function (c) { totc += num(c.total) * signo(c); igvc += num(c.igv) * signo(c); });
      r.compras = { total: totc, igv: igvc, n: C.length };
      var pp = 0, vencp = 0, np = 0;
      todos(fc, 'purchases').filter(compraPendiente).forEach(function (c) { var m = num(c.montoNetoPendiente != null ? c.montoNetoPendiente : c.total); pp += m; np++; if ((c.fechaVencimiento || c.fechaEmision || '9') < hoy.fecha) vencp += m; });
      r.pagar = { total: pp, vencido: vencp, n: np };
    }
    if (fv || fc) r.igv = { neto: (r.ventas ? r.ventas.igv : 0) - (r.compras ? r.compras.igv : 0) };
    if (fj) {
      var ing = 0, egr = 0;
      lista(fj, 'movimientos', hoy.per).forEach(function (m) { (m.lineas || []).forEach(function (l) { if (/^10/.test(String(l.cuenta || ''))) { ing += num(l.debe); egr += num(l.haber); } }); });
      r.caja = { ingresos: ing, egresos: egr, neto: ing - egr };
    }
    return r;
  }

  function estilos() {
    if (document.getElementById('mps-inicio-css')) return;
    var st = document.createElement('style'); st.id = 'mps-inicio-css';
    st.textContent = [
      '#mps-tablero{margin-bottom:16px}',
      '#mps-tablero .t-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}',
      '#mps-tablero a.cifra{display:block;text-decoration:none;color:inherit;background:#f8fafc;border:1px solid var(--line,#e2e8f0);border-radius:13px;padding:13px 14px;transition:border-color .15s,box-shadow .15s}',
      '#mps-tablero a.cifra:hover,#mps-tablero a.cifra:focus-visible{border-color:#0f766e;box-shadow:0 8px 20px rgba(15,23,42,.08);outline:none}',
      '#mps-tablero .et{font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px}',
      '#mps-tablero .val{font-size:22px;font-weight:800;margin-top:4px;color:#0f172a;font-variant-numeric:tabular-nums}',
      '#mps-tablero .sub{font-size:12px;color:#64748b;margin-top:3px;line-height:1.35}',
      '#mps-tablero .sub b.mal{color:#b91c1c}',
      '#mps-tablero .nota{font-size:11.5px;color:#64748b;margin-top:10px;line-height:1.4}',
      '#mps-tablero .act{border:0;background:none;color:#0f766e;font:600 12px inherit;cursor:pointer;text-decoration:underline;padding:0}',
      '@media (max-width:980px){#mps-tablero .t-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '@media (max-width:640px){#mps-tablero .t-grid{grid-template-columns:1fr 1fr;gap:9px}#mps-tablero .val{font-size:18px}#mps-tablero a.cifra{padding:11px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function tarjeta(href, etiqueta, valor, sub) {
    return '<a class="cifra" href="' + href + '"><div class="et">' + etiqueta + '</div><div class="val">' + valor + '</div><div class="sub">' + sub + '</div></a>';
  }

  function pintar(cont, r, hoy, accesos, fechaMax, nombreEmpresa) {
    var sinAcceso = '<span title="Tu usuario no tiene acceso a este módulo o todavía no hay datos guardados">Sin datos aún</span>';
    var mesTxt = hoy.mes + ' ' + hoy.anio;
    var html = '<div class="panel-head"><div><h2>Resumen de ' + esc(nombreEmpresa || 'tu empresa') + '</h2><p>Cifras de ' + mesTxt + '. Toca una para ver el detalle.</p></div>' +
      '<button type="button" class="act" id="mps-tablero-act">Actualizar</button></div><div class="t-grid">';
    html += tarjeta(enlace('01', 'registro'), 'Ventas del mes', r.ventas ? soles(r.ventas.total) : '—', r.ventas ? r.ventas.n + ' comprobante' + (r.ventas.n === 1 ? '' : 's') : sinAcceso);
    html += tarjeta(enlace('02', 'registro'), 'Compras y gastos del mes', r.compras ? soles(r.compras.total) : '—', r.compras ? r.compras.n + ' comprobante' + (r.compras.n === 1 ? '' : 's') : sinAcceso);
    html += tarjeta(enlace('07', 'impuestos'), 'IGV estimado del mes', r.igv ? soles(Math.abs(r.igv.neto)) : '—', r.igv ? (r.igv.neto >= 0 ? 'por pagar (aproximado)' : 'a favor (aproximado)') : sinAcceso);
    html += tarjeta(enlace('03', 'registro'), 'Caja y bancos del mes', r.caja ? soles(r.caja.neto) : '—', r.caja ? 'entró ' + soles(r.caja.ingresos) + ' · salió ' + soles(r.caja.egresos) : sinAcceso);
    html += tarjeta(enlace('07', 'cxc'), 'Te deben (por cobrar)', r.cobrar ? soles(r.cobrar.total) : '—', r.cobrar ? (r.cobrar.vencido > 0 ? '<b class="mal">' + soles(r.cobrar.vencido) + ' vencido</b>' : 'nada vencido') : sinAcceso);
    html += tarjeta(enlace('07', 'cxp'), 'Debes (por pagar)', r.pagar ? soles(r.pagar.total) : '—', r.pagar ? (r.pagar.vencido > 0 ? '<b class="mal">' + soles(r.pagar.vencido) + ' vencido</b>' : 'nada vencido') : sinAcceso);
    html += '</div><p class="nota">Cifras aproximadas, calculadas con lo registrado en Ventas, Compras y Caja y Bancos' + (fechaMax ? ' (último guardado ' + hace(fechaMax) + ')' : '') + '. El IGV exacto y los estados financieros están en 07 Reportes.</p>';
    cont.innerHTML = html;
    cont.hidden = false;
    var b = document.getElementById('mps-tablero-act');
    if (b) b.addEventListener('click', function () { cargar(true); });
  }

  var cliente = null;
  async function cargar(forzar) {
    var cont = document.getElementById('mps-tablero');
    if (!cont || !haySesion() || !empresaId() || !window.supabase || !window.supabase.createClient) return;
    estilos();
    var emp = empresaId(), hoy = hoyLima();
    var cacheK = 'mps_tablero_' + emp;
    if (!forzar) {
      try { var c = JSON.parse(sessionStorage.getItem(cacheK) || 'null'); if (c && Date.now() - c.t < 120000) { pintar(cont, c.r, hoy, null, c.f, c.n); return; } } catch (e) {}
    }
    try {
      cliente = cliente || window.supabase.createClient(URL_SB, CLAVE_SB, { auth: { persistSession: true, autoRefreshToken: true } });
      var res = await cliente.from('app_config').select('app, valor, actualizado_en').eq('empresa_id', emp).eq('clave', 'snap_reportes').in('app', ['ventas', 'compras', 'caja']);
      if (res.error) throw res.error;
      var fotos = {}, fechaMax = null;
      (res.data || []).forEach(function (f) { if (f && f.valor && typeof f.valor === 'object') { fotos[f.app] = f.valor; if (!fechaMax || f.actualizado_en > fechaMax) fechaMax = f.actualizado_en; } });
      var nombre = '';
      try { var fe = await cliente.from('empresas').select('nombre_comercial, razon_social').eq('id', emp).maybeSingle(); if (fe.data) nombre = fe.data.nombre_comercial || fe.data.razon_social || ''; } catch (e2) {}
      var r = calcular(fotos, hoy);
      try { sessionStorage.setItem(cacheK, JSON.stringify({ t: Date.now(), r: r, f: fechaMax, n: nombre })); } catch (e3) {}
      pintar(cont, r, hoy, null, fechaMax, nombre);
    } catch (e) {
      console.warn('[MYPECAR] Tablero de inicio: no se pudo leer los datos.', e);
      cont.hidden = true; // sin conexión o sin permiso: la pantalla queda como siempre
    }
  }

  window.MypecarInicio = { calcular: calcular, cargar: cargar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { cargar(false); }); else cargar(false);
})();
