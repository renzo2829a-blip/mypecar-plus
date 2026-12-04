/* MYPECAR PLUS — Caja Chica / Fondo Fijo (pestaña de 03 Caja y Bancos) — 2026-12-02
 *
 * Método de fondo fijo estricto: la cuenta 102 queda constante; los gastos se contabilizan
 * UNA sola vez, cuando la liquidación está autorizada y se registra el reembolso.
 *
 * Fuente única: la liquidación. De ella se derivan (con marca de origen, sin digitar dos veces):
 *   - un movimiento de Egreso en 03 por el total del reembolso (origenCarga:'cajachica', bloqueado);
 *   - las filas de Gastos Reparados en 04 (origenCarga:'cajachica'), para las líneas sin comprobante válido;
 *   - las líneas con factura quedan para 02 (el movimiento paga la cuenta 4212 con referencia a cada factura).
 *
 * Datos:
 *   config.cajaChica = { fondos: [...], correlativos: {...} }          (viaja con la configuración de 03)
 *   periodsData[AAAA-MM].cajaChica = { liquidaciones: [...] }          (viaja con el periodo, igual que los movimientos)
 */
(function (global) {
  'use strict';

  var TIPOS_DOC = [
    { c: '01', n: 'Factura', dest: 'compras' },
    { c: '02', n: 'Recibo por honorarios', dest: 'compras' },
    { c: '03', n: 'Boleta de venta', dest: 'directo' },
    { c: '12', n: 'Ticket de máquina registradora', dest: 'directo' },
    { c: 'MOV', n: 'Planilla de movilidad', dest: 'directo' },
    { c: '00', n: 'Recibo simple / vale de caja', dest: 'reparado' },
    { c: 'DJ', n: 'Declaración jurada', dest: 'reparado' },
    { c: 'NA', n: 'Sin documento', dest: 'reparado' }
  ];
  var DESTINOS = {
    compras: 'Registro de Compras (02)',
    directo: 'Gasto directo (sin 02)',
    reparado: 'Gastos Reparados (65999)'
  };
  var ESTADOS = {
    borrador: ['Borrador', 'bg-slate-100 text-slate-700 border-slate-300'],
    presentada: ['Presentada', 'bg-amber-100 text-amber-800 border-amber-300'],
    observada: ['Observada', 'bg-orange-100 text-orange-800 border-orange-300'],
    rechazada: ['Rechazada', 'bg-rose-100 text-rose-800 border-rose-300'],
    autorizada: ['Autorizada', 'bg-sky-100 text-sky-800 border-sky-300'],
    reembolsada: ['Reembolsada', 'bg-emerald-100 text-emerald-800 border-emerald-300'],
    anulada: ['Anulada', 'bg-slate-200 text-slate-500 border-slate-300']
  };
  var BILLETES = [200, 100, 50, 20, 10];
  var MONEDAS = [5, 2, 1, 0.5, 0.2, 0.1];
  var MOTIVO_DEFAULT = 'Sin comprobante de pago (Art. 44 inc. j) LIR)';

  var ST = { fondoId: null, liqId: null, verConfig: false, editLinea: null, verReembolso: false, verFisico: null, usuario: null };

  // ---------- utilidades ----------
  function R2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function num(v) { var x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(x) ? 0 : x; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return R2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function hoy() { try { return hoyPeru(); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function fechaPeru(f) { var p = String(f || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : (f || ''); }
  function ultimoDia(per) { var p = per.split('-'); return per + '-' + String(new Date(+p[0], +p[1], 0).getDate()).padStart(2, '0'); }
  function $(id) { return document.getElementById(id); }
  function val(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function tipoDoc(c) { for (var i = 0; i < TIPOS_DOC.length; i++) if (TIPOS_DOC[i].c === c) return TIPOS_DOC[i]; return TIPOS_DOC[TIPOS_DOC.length - 1]; }
  function nombreUsuario() { return (typeof config !== 'undefined' && config.usuarioActivo) || ''; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); }
  function cuentaDe(raw) { var c = String(raw || '').split(' - ')[0].trim(); return /^\d{2,}$/.test(c) ? c : ''; }
  function existeCuenta(c) { try { return getAllAccounts().some(function (a) { return a.codigo === c; }); } catch (e) { return true; } }
  function nombreCuenta(c) { try { return getAccountName(c); } catch (e) { return c; } }

  function cfg() {
    if (!config.cajaChica || typeof config.cajaChica !== 'object') config.cajaChica = { fondos: [], correlativos: {} };
    if (!Array.isArray(config.cajaChica.fondos)) config.cajaChica.fondos = [];
    if (!config.cajaChica.correlativos) config.cajaChica.correlativos = {};
    return config.cajaChica;
  }
  function datosPeriodo(per) {
    if (!periodsData[per]) periodsData[per] = { movimientos: [] };
    var p = periodsData[per];
    if (!p.cajaChica || !Array.isArray(p.cajaChica.liquidaciones)) p.cajaChica = { liquidaciones: [] };
    return p.cajaChica;
  }
  function liqsPeriodo(per) { var p = periodsData[per || config.periodoActivo]; return (p && p.cajaChica && Array.isArray(p.cajaChica.liquidaciones)) ? p.cajaChica.liquidaciones : []; }
  function todasLasLiqs() {
    var out = [];
    Object.keys(periodsData).sort().forEach(function (per) { liqsPeriodo(per).forEach(function (l) { out.push({ per: per, liq: l }); }); });
    return out;
  }
  function fondoDe(id) { var f = cfg().fondos; for (var i = 0; i < f.length; i++) if (f[i].id === id) return f[i]; return null; }
  function liqActual() { var l = liqsPeriodo(); for (var i = 0; i < l.length; i++) if (l[i].id === ST.liqId) return l[i]; return null; }
  function bloqueada(liq) { return !(liq.estado === 'borrador' || liq.estado === 'observada'); }

  async function guardar(per) {
    if (per === config.periodoActivo) await persistActivePeriod();
    else await storageSet(claveDePeriodo(per), periodsData[per]);
    await persistAll();
  }
  function refrescarTodo() {
    try { updateCalculations(); } catch (e) {}
    try { renderRegistro(); } catch (e) {}
    try { generateAsientoResumen(); } catch (e) {}
    try { actualizarBadgeAlertas(); } catch (e) {}
    try { renderPeriodSelectors(); } catch (e) {}
    render();
  }
  function bit(accion, detalle) { try { registrarBitacora(accion, 'caja chica', detalle); } catch (e) {} }
  function aviso(msg, tipo) { try { showToast(msg, tipo || 'success'); } catch (e) { (window.mpsAlerta || window.alert.bind(window))(msg); } }

  // identidad del usuario con sesión (para impedir que quien elabora también autorice)
  function cargarUsuario() {
    try {
      var cli = global.MypecarSync && global.MypecarSync.obtenerClienteSupabase && global.MypecarSync.obtenerClienteSupabase();
      if (!cli) return;
      cli.auth.getUser().then(function (r) {
        var u = r && r.data && r.data.user;
        if (u) ST.usuario = { id: u.id, email: String(u.email || '').toLowerCase() };
      }).catch(function () {});
    } catch (e) {}
  }
  function quien() {
    return { nombre: nombreUsuario() || (ST.usuario && ST.usuario.email) || 'Sin identificar', userId: ST.usuario ? ST.usuario.id : '', email: ST.usuario ? ST.usuario.email : '', fecha: new Date().toISOString() };
  }
  function mismaPersona(a, b) {
    if (!a || !b) return false;
    if (a.userId && b.userId) return a.userId === b.userId;
    return !!a.nombre && !!b.nombre && norm(a.nombre) === norm(b.nombre);
  }

  // ---------- cálculos ----------
  function totales(liq) {
    var t = { total: 0, compras: 0, directo: 0, reparado: 0, igv: 0, n: (liq.lineas || []).length };
    (liq.lineas || []).forEach(function (l) {
      var x = R2(l.total); t.total += x; t[l.destino] = (t[l.destino] || 0) + x; t.igv += R2(l.igv || 0);
    });
    t.total = R2(t.total); t.compras = R2(t.compras); t.directo = R2(t.directo); t.reparado = R2(t.reparado); t.igv = R2(t.igv);
    return t;
  }
  function efectivoContado(liq) {
    var a = liq.arqueo || {}; var s = 0;
    BILLETES.concat(MONEDAS).forEach(function (d) { s += d * (parseInt((a.conteo || {})[String(d)], 10) || 0); });
    return R2(s);
  }
  function cuadre(liq, fondo) {
    var t = totales(liq), ef = efectivoContado(liq), vales = R2((liq.arqueo && liq.arqueo.vales) || 0);
    var diferencia = R2((fondo ? num(fondo.monto) : 0) - (ef + t.total + vales));
    return { efectivo: ef, vales: vales, gastos: t.total, diferencia: diferencia };
  }
  function excesosLinea(fondo, l) {
    var out = [];
    if (!fondo) return out;
    if (num(fondo.topeItem) > 0 && R2(l.total) > num(fondo.topeItem)) out.push('Supera el tope por gasto (S/ ' + fmt(fondo.topeItem) + ')');
    if (l.destino === 'reparado' && num(fondo.topeItemSinComp) > 0 && R2(l.total) > num(fondo.topeItemSinComp)) out.push('Supera el tope por gasto sin comprobante (S/ ' + fmt(fondo.topeItemSinComp) + ')');
    if (l.tipoDoc === 'MOV' && num(fondo.topeMovilidad) > 0 && R2(l.total) > num(fondo.topeMovilidad)) out.push('Supera el tope de movilidad (S/ ' + fmt(fondo.topeMovilidad) + ')');
    return out;
  }
  function excesosLiq(fondo, liq) {
    var out = [], t = totales(liq);
    if (!fondo) return out;
    if (num(fondo.topeSinCompLiq) > 0 && t.reparado > num(fondo.topeSinCompLiq)) out.push('Gastos sin comprobante por S/ ' + fmt(t.reparado) + ' superan el tope por liquidación (S/ ' + fmt(fondo.topeSinCompLiq) + ')');
    if (num(fondo.monto) > 0 && t.total > num(fondo.monto)) out.push('El total de la liquidación supera el fondo asignado (S/ ' + fmt(fondo.monto) + ')');
    return out;
  }
  function requiereGerencia(fondo, liq) { return !!fondo && num(fondo.topeGerencia) > 0 && totales(liq).total >= num(fondo.topeGerencia); }
  function claveDoc(l) { return [l.tipoDoc, String(l.serie || '').trim().toUpperCase(), String(l.numero || '').replace(/^0+/, ''), String(l.proveedorRuc || '').trim()].join('|'); }
  function docRepetido(l, liqPropia, lineaIdExcluir) {
    if (!l.serie || !l.numero) return null;
    var k = claveDoc(l), r = null;
    todasLasLiqs().forEach(function (x) {
      if (x.liq.estado === 'anulada' || x.liq.estado === 'rechazada') return;
      (x.liq.lineas || []).forEach(function (o) {
        if (x.liq === liqPropia && o.id === lineaIdExcluir) return;
        if (claveDoc(o) === k) r = x.liq.numero;
      });
    });
    return r;
  }
  function estaEn02(l) {
    try {
      if (!facturasProvisionadasInfo || !Array.isArray(facturasProvisionadas)) return null; // sin datos de 02 cargados
      var k = claveFacturaC(l.serie, l.numero, l.proveedorRuc);
      return facturasProvisionadas.some(function (f) { return f.tipoDoc === l.tipoDoc && claveFacturaC(f.serie, f.numero, f.proveedorRuc) === k; });
    } catch (e) { return null; }
  }

  // ---------- vista principal ----------
  function render() {
    var cont = $('tab-cajachica'); if (!cont) return;
    var c = cfg();
    if (!ST.fondoId || !fondoDe(ST.fondoId)) ST.fondoId = c.fondos.length ? c.fondos[0].id : null;
    var h = '';
    h += '<div class="flex flex-wrap items-center justify-between gap-3">'
      + '<div><h2 class="text-xl font-black text-slate-800 flex items-center gap-2"><i class="fa-solid fa-sack-dollar text-amber-600"></i> Caja Chica / Fondo Fijo</h2>'
      + '<p class="text-xs text-slate-500 mt-0.5">Fondo fijo estricto: la 102 se mantiene constante y los gastos se contabilizan al reembolsar una liquidación autorizada. Periodo: <b>' + esc(formatPeriodoLabel(config.periodoActivo)) + '</b>.</p></div>'
      + '<div class="flex flex-wrap gap-2 no-print">'
      + '<button onclick="CajaChica.nuevoFondo()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300 hover:bg-slate-50"><i class="fa-solid fa-plus"></i> Nuevo fondo</button>'
      + (ST.fondoId ? '<button onclick="CajaChica.configurar()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300 hover:bg-slate-50"><i class="fa-solid fa-sliders"></i> Configurar fondo y topes</button>'
        + '<button onclick="CajaChica.moverFondo()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300 hover:bg-slate-50"><i class="fa-solid fa-right-left"></i> Constituir / ajustar fondo</button>'
        + '<button onclick="CajaChica.nuevaLiquidacion()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-600 text-white hover:bg-amber-700"><i class="fa-solid fa-file-circle-plus"></i> Nueva liquidación</button>' : '')
      + '</div></div>';

    if (!c.fondos.length) {
      h += '<div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 text-sm text-amber-900">Todavía no hay un fondo de caja chica. Crea uno con <b>Nuevo fondo</b>: indica el custodio, el jefe inmediato, el monto del fondo y los topes de la política de la empresa.</div>';
      cont.innerHTML = h; if (ST.verConfig) cont.insertAdjacentHTML('beforeend', formFondo(null)); return;
    }
    if (c.fondos.length > 1) {
      h += '<div class="no-print flex items-center gap-2 text-xs"><span class="font-semibold text-slate-600">Fondo:</span><select onchange="CajaChica.elegirFondo(this.value)" class="border border-slate-300 rounded-lg px-2 py-1">'
        + c.fondos.map(function (f) { return '<option value="' + esc(f.id) + '"' + (f.id === ST.fondoId ? ' selected' : '') + '>' + esc(f.nombre) + '</option>'; }).join('') + '</select></div>';
    }
    var fondo = fondoDe(ST.fondoId);
    h += kpis(fondo);
    if (ST.verConfig) h += formFondo(ST.nuevo ? null : fondo);
    h += listaLiquidaciones(fondo);
    var liq = liqActual();
    if (liq) h += editor(liq, fondo);
    cont.innerHTML = h;
  }

  function saldoContable102(fondo) {
    try { return R2(signoAcumuladoCuenta(fondo.cuenta || '102')); } catch (e) { return 0; }
  }
  function pendientes(fondo) {
    var s = 0;
    todasLasLiqs().forEach(function (x) { if (x.liq.fondoId === fondo.id && ['borrador', 'presentada', 'observada', 'autorizada'].indexOf(x.liq.estado) >= 0) s += totales(x.liq).total; });
    return R2(s);
  }
  function ultimaLiqReembolsada(fondo) {
    var f = '';
    todasLasLiqs().forEach(function (x) { if (x.liq.fondoId === fondo.id && x.liq.estado === 'reembolsada' && x.liq.reembolso && x.liq.reembolso.fecha > f) f = x.liq.reembolso.fecha; });
    return f;
  }
  function kpis(fondo) {
    var pend = pendientes(fondo), pct = num(fondo.monto) > 0 ? Math.round(pend / num(fondo.monto) * 100) : 0;
    var u = ultimaLiqReembolsada(fondo);
    function card(t, v, sub, cls) { return '<div class="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm"><p class="text-[11px] font-semibold text-slate-500">' + t + '</p><p class="text-xl font-black font-mono mt-1 ' + (cls || 'text-slate-800') + '">' + v + '</p><p class="text-[11px] text-slate-500 mt-0.5">' + sub + '</p></div>'; }
    return '<div class="grid grid-cols-2 lg:grid-cols-4 gap-4">'
      + card('Fondo asignado', 'S/ ' + fmt(fondo.monto), 'Custodio: ' + esc(fondo.custodio && fondo.custodio.nombre || 'sin definir'))
      + card('Saldo contable cuenta ' + esc(fondo.cuenta || '102'), 'S/ ' + fmt(saldoContable102(fondo)), 'Debe coincidir con el fondo asignado', 'text-indigo-700')
      + card('Gastos por reembolsar', 'S/ ' + fmt(pend), pct + '% del fondo' + (num(fondo.pctAlerta) > 0 && pct >= num(fondo.pctAlerta) ? ' · presenta la liquidación' : ''), pct >= (num(fondo.pctAlerta) || 70) ? 'text-rose-700' : 'text-amber-700')
      + card('Último reembolso', u ? fechaPeru(u) : '—', num(fondo.diasMax) > 0 ? 'Máximo ' + num(fondo.diasMax) + ' días sin liquidar' : 'Sin plazo definido')
      + '</div>';
  }

  function listaLiquidaciones(fondo) {
    var ls = liqsPeriodo().filter(function (l) { return l.fondoId === fondo.id; });
    var h = '<div class="bg-white p-5 rounded-2xl shadow-sm border border-slate-200"><h3 class="font-bold text-slate-800 mb-3 flex items-center gap-2"><i class="fa-solid fa-list-check text-amber-600"></i> Liquidaciones del periodo</h3>';
    if (!ls.length) return h + '<p class="text-xs text-slate-500">No hay liquidaciones en este periodo. Usa <b>Nueva liquidación</b>.</p></div>';
    h += '<div class="overflow-x-auto"><table class="w-full text-xs"><thead class="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th class="p-2 text-left">N°</th><th class="p-2 text-left">Fecha</th><th class="p-2 text-right">Documentos</th><th class="p-2 text-right">Total S/</th><th class="p-2 text-center">Estado</th><th class="p-2 text-center no-print">Acción</th></tr></thead><tbody class="divide-y divide-slate-100">';
    ls.forEach(function (l) {
      var t = totales(l), e = ESTADOS[l.estado] || ESTADOS.borrador;
      h += '<tr class="' + (l.id === ST.liqId ? 'bg-amber-50' : '') + '"><td class="p-2 font-mono font-bold">' + esc(l.numero) + '</td><td class="p-2">' + fechaPeru(l.fecha) + '</td><td class="p-2 text-right">' + t.n + '</td><td class="p-2 text-right font-mono">' + fmt(t.total) + '</td>'
        + '<td class="p-2 text-center"><span class="inline-block text-[10px] font-bold border rounded px-2 py-0.5 ' + e[1] + '">' + e[0] + '</span></td>'
        + '<td class="p-2 text-center no-print"><button onclick="CajaChica.abrir(\'' + esc(l.id) + '\')" class="px-2 py-1 rounded bg-slate-800 text-white text-[10px] font-bold">' + (l.id === ST.liqId ? 'Abierta' : 'Abrir') + '</button></td></tr>';
    });
    return h + '</tbody></table></div></div>';
  }

  // ---------- fondo: configuración ----------
  function inp(id, label, v, extra) { return '<label class="block text-[11px] font-semibold text-slate-600">' + label + '<input id="' + id + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + ' class="mt-0.5 w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-normal text-slate-800"></label>'; }
  function formFondo(f) {
    f = f || { id: '', nombre: '', cuenta: '102', monto: '', custodio: {}, jefe: {}, gerencia: {}, area: '', cuentaReembolso: '1041' };
    var h = '<div class="bg-white p-5 rounded-2xl shadow-sm border-2 border-amber-300 space-y-4 no-print"><h3 class="font-bold text-slate-800">' + (f.id ? 'Configurar fondo' : 'Nuevo fondo') + ' — datos y topes de la política de la empresa</h3>'
      + '<div class="grid grid-cols-1 md:grid-cols-4 gap-3">'
      + inp('ccf-nombre', 'Nombre del fondo (ej. Caja chica Administración)', f.nombre)
      + inp('ccf-area', 'Área o centro de costo', f.area)
      + inp('ccf-cuenta', 'Cuenta del fondo', f.cuenta || '102')
      + inp('ccf-monto', 'Monto del fondo asignado (S/)', f.monto, 'type="number" step="0.01"')
      + '</div><div class="grid grid-cols-1 md:grid-cols-4 gap-3">'
      + inp('ccf-cus-nombre', 'Custodio — nombre', f.custodio && f.custodio.nombre) + inp('ccf-cus-dni', 'Custodio — DNI', f.custodio && f.custodio.dni) + inp('ccf-cus-cargo', 'Custodio — cargo', f.custodio && f.custodio.cargo) + inp('ccf-cus-email', 'Custodio — correo (opcional)', f.custodio && f.custodio.email)
      + inp('ccf-jefe-nombre', 'Jefe inmediato — nombre', f.jefe && f.jefe.nombre) + inp('ccf-jefe-cargo', 'Jefe inmediato — cargo', f.jefe && f.jefe.cargo) + inp('ccf-jefe-email', 'Jefe inmediato — correo de su usuario (para autorizar en el sistema)', f.jefe && f.jefe.email)
      + inp('ccf-cuenta-reemb', 'Cuenta desde la que se reembolsa', f.cuentaReembolso || '1041')
      + inp('ccf-ger-nombre', 'Gerencia — nombre', f.gerencia && f.gerencia.nombre) + inp('ccf-ger-cargo', 'Gerencia — cargo', f.gerencia && f.gerencia.cargo) + inp('ccf-ger-email', 'Gerencia — correo de su usuario', f.gerencia && f.gerencia.email)
      + '</div><div class="border-t pt-3"><p class="text-[11px] font-bold text-slate-700 mb-2">Topes y reglas (0 = sin tope)</p><div class="grid grid-cols-2 md:grid-cols-4 gap-3">'
      + inp('ccf-t-item', 'Tope por gasto individual (S/)', f.topeItem, 'type="number" step="0.01"')
      + inp('ccf-t-item-sc', 'Tope por gasto sin comprobante (S/)', f.topeItemSinComp, 'type="number" step="0.01"')
      + inp('ccf-t-liq-sc', 'Tope de gastos sin comprobante por liquidación (S/)', f.topeSinCompLiq, 'type="number" step="0.01"')
      + inp('ccf-t-mov', 'Tope de movilidad por día (S/)', f.topeMovilidad, 'type="number" step="0.01"')
      + inp('ccf-t-ger', 'Liquidación desde la cual aprueba gerencia (S/)', f.topeGerencia, 'type="number" step="0.01"')
      + inp('ccf-pct', 'Avisar cuando el fondo se consumió (%)', f.pctAlerta == null ? 70 : f.pctAlerta, 'type="number" step="1"')
      + inp('ccf-dias', 'Días máximos entre liquidaciones', f.diasMax == null ? 30 : f.diasMax, 'type="number" step="1"')
      + '<label class="flex items-end gap-2 text-[11px] font-semibold text-slate-600 pb-1.5"><input type="checkbox" id="ccf-bloq" ' + (f.bloquearExceso ? 'checked' : '') + '> Exigir justificación si un gasto excede el tope</label>'
      + '</div></div><div class="flex gap-2"><button onclick="CajaChica.guardarFondo(\'' + esc(f.id) + '\')" class="px-4 py-1.5 text-xs font-bold rounded-lg bg-amber-600 text-white">Guardar fondo</button><button onclick="CajaChica.cerrarConfig()" class="px-4 py-1.5 text-xs font-bold rounded-lg bg-slate-200">Cancelar</button></div></div>';
    return h;
  }
  async function guardarFondo(id) {
    var c = cfg(), nuevo = !id, f = nuevo ? { id: 'cf' + Date.now() } : fondoDe(id);
    if (!f) return;
    var nombre = val('ccf-nombre'), monto = num(val('ccf-monto')), cuenta = cuentaDe(val('ccf-cuenta')) || '102', cr = cuentaDe(val('ccf-cuenta-reemb')) || '1041';
    if (!nombre) { aviso('Escribe el nombre del fondo.', 'error'); return; }
    if (!(monto > 0)) { aviso('Indica el monto del fondo asignado.', 'error'); return; }
    if (!existeCuenta(cuenta)) { aviso('La cuenta ' + cuenta + ' no existe en el catálogo.', 'error'); return; }
    if (!existeCuenta(cr)) { aviso('La cuenta de reembolso ' + cr + ' no existe en el catálogo.', 'error'); return; }
    var cusNombre = val('ccf-cus-nombre');
    if (!cusNombre) { aviso('Indica el nombre del custodio.', 'error'); return; }
    Object.assign(f, {
      nombre: nombre, area: val('ccf-area'), cuenta: cuenta, monto: R2(monto), cuentaReembolso: cr,
      custodio: { nombre: cusNombre, dni: val('ccf-cus-dni'), cargo: val('ccf-cus-cargo'), email: val('ccf-cus-email').toLowerCase() },
      jefe: { nombre: val('ccf-jefe-nombre'), cargo: val('ccf-jefe-cargo'), email: val('ccf-jefe-email').toLowerCase() },
      gerencia: { nombre: val('ccf-ger-nombre'), cargo: val('ccf-ger-cargo'), email: val('ccf-ger-email').toLowerCase() },
      topeItem: num(val('ccf-t-item')), topeItemSinComp: num(val('ccf-t-item-sc')), topeSinCompLiq: num(val('ccf-t-liq-sc')), topeMovilidad: num(val('ccf-t-mov')),
      topeGerencia: num(val('ccf-t-ger')), pctAlerta: num(val('ccf-pct')), diasMax: num(val('ccf-dias')), bloquearExceso: !!($('ccf-bloq') && $('ccf-bloq').checked)
    });
    if (nuevo) c.fondos.push(f);
    ST.fondoId = f.id; ST.verConfig = false; ST.nuevo = false;
    bit(nuevo ? 'crear' : 'editar', (nuevo ? 'Fondo creado: ' : 'Fondo modificado: ') + f.nombre + ' — S/ ' + fmt(f.monto));
    await persistAll();
    aviso('Fondo guardado.'); refrescarTodo();
  }

  // constitución / ajuste del fondo (movimiento de transferencia entre cuentas de efectivo)
  async function moverFondo() {
    var fondo = fondoDe(ST.fondoId); if (!fondo) return;
    var ms = prompt('Monto a trasladar al fondo (S/). Usa un número negativo para devolver efectivo del fondo a caja o bancos:', String(fondo.monto));
    if (ms == null) return; var m = R2(num(ms)); if (!m) { aviso('Monto no válido.', 'error'); return; }
    var fecha = prompt('Fecha del movimiento (AAAA-MM-DD):', hoy()); if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) { aviso('Fecha no válida.', 'error'); return; }
    var origen = cuentaDe(prompt('Cuenta de origen (o destino si devuelves):', fondo.cuentaReembolso || '1041') || ''); if (!origen || !existeCuenta(origen)) { aviso('Cuenta no válida.', 'error'); return; }
    var per = fecha.slice(0, 7); datosPeriodo(per);
    var lista = per === config.periodoActivo ? movimientos : periodsData[per].movimientos;
    var id = lista.length ? Math.max.apply(null, lista.map(function (x) { return x.id; })) + 1 : 1;
    var abs = Math.abs(m), cf = fondo.cuenta || '102';
    var lineas = m > 0 ? [{ cuenta: cf, cc: '', debe: abs, haber: 0 }, { cuenta: origen, cc: '', debe: 0, haber: abs }] : [{ cuenta: origen, cc: '', debe: abs, haber: 0 }, { cuenta: cf, cc: '', debe: 0, haber: abs }];
    lista.push({ id: id, fecha: fecha, tipo: 'Transferencia', categoria: 'Caja Chica', concepto: (m > 0 ? 'Constitución / aumento del fondo fijo — ' : 'Devolución del fondo fijo — ') + fondo.nombre, lineas: lineas, prestamo: null, pagoPrestamo: null, moneda: 'PEN', tipoCambio: 1, totalMonedaOriginal: null, origenCarga: 'cajachica', cajaChica: { tipo: 'fondo', fondoId: fondo.id }, registradoPor: nombreUsuario() || 'Sin identificar', fechaRegistro: new Date().toISOString() });
    bit('crear', 'Movimiento del fondo ' + fondo.nombre + ': S/ ' + fmt(m) + ' el ' + fecha);
    await guardar(per);
    aviso('Movimiento del fondo registrado en 03.'); refrescarTodo();
  }

  // ---------- liquidaciones ----------
  async function nuevaLiquidacion() {
    var fondo = fondoDe(ST.fondoId); if (!fondo) return;
    var abierta = null;
    todasLasLiqs().forEach(function (x) { if (x.liq.fondoId === fondo.id && ['borrador', 'presentada', 'observada', 'autorizada'].indexOf(x.liq.estado) >= 0) abierta = x; });
    if (abierta) { aviso('Ya hay una liquidación abierta (' + abierta.liq.numero + '). Termina su reembolso o anúlala antes de abrir otra.', 'error'); return; }
    var per = config.periodoActivo, anio = per.slice(0, 4), c = cfg(), k = fondo.id + '_' + anio;
    c.correlativos[k] = (c.correlativos[k] || 0) + 1;
    var idx = c.fondos.indexOf(fondo) + 1;
    var f = hoy().indexOf(per) === 0 ? hoy() : ultimoDia(per);
    var liq = { id: 'lq' + Date.now(), numero: 'CC' + idx + '-' + anio + '-' + String(c.correlativos[k]).padStart(3, '0'), fondoId: fondo.id, periodo: per, fecha: f, desde: per + '-01', hasta: f, estado: 'borrador', lineas: [], arqueo: { conteo: {}, vales: 0, valesDetalle: '' }, observacion: '', historial: [] };
    datosPeriodo(per).liquidaciones.push(liq);
    liq.historial.push({ fecha: new Date().toISOString(), usuario: nombreUsuario() || 'Sin identificar', accion: 'Liquidación creada' });
    ST.liqId = liq.id; ST.editLinea = null;
    bit('crear', 'Liquidación ' + liq.numero);
    await guardar(per); refrescarTodo();
  }
  function abrir(id) { ST.liqId = ST.liqId === id ? null : id; ST.editLinea = null; ST.verReembolso = false; ST.verFisico = null; render(); }

  function pasoHist(liq, accion) { liq.historial = liq.historial || []; liq.historial.push({ fecha: new Date().toISOString(), usuario: nombreUsuario() || 'Sin identificar', accion: accion }); }

  function editor(liq, fondo) {
    var e = ESTADOS[liq.estado] || ESTADOS.borrador, t = totales(liq), cu = cuadre(liq, fondo), edit = !bloqueada(liq);
    var h = '<div class="bg-white p-5 rounded-2xl shadow-sm border-2 border-slate-300 space-y-5 print-area"><div class="flex flex-wrap items-start justify-between gap-3">'
      + '<div><h3 class="text-lg font-black text-slate-800">Liquidación ' + esc(liq.numero) + ' <span class="ml-2 text-[11px] font-bold border rounded px-2 py-0.5 align-middle ' + e[1] + '">' + e[0] + '</span></h3>'
      + '<p class="text-xs text-slate-500">' + esc(fondo.nombre) + ' · Custodio: ' + esc(fondo.custodio && fondo.custodio.nombre) + ' · Jefe inmediato: ' + esc(fondo.jefe && fondo.jefe.nombre || 'sin definir') + '</p></div>'
      + '<div class="flex gap-2 no-print"><button onclick="CajaChica.imprimir()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-800 text-white"><i class="fa-solid fa-print"></i> Imprimir / PDF</button></div></div>';

    // datos generales
    h += '<div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">'
      + '<label class="font-semibold text-slate-600">Fecha de liquidación<input type="date" id="ccl-fecha" value="' + esc(liq.fecha) + '" ' + (edit ? '' : 'disabled') + ' onchange="CajaChica.datosGenerales()" class="mt-0.5 w-full border border-slate-300 rounded-lg px-2 py-1.5 font-normal"></label>'
      + '<label class="font-semibold text-slate-600">Gastos desde<input type="date" id="ccl-desde" value="' + esc(liq.desde) + '" ' + (edit ? '' : 'disabled') + ' onchange="CajaChica.datosGenerales()" class="mt-0.5 w-full border border-slate-300 rounded-lg px-2 py-1.5 font-normal"></label>'
      + '<label class="font-semibold text-slate-600">Gastos hasta<input type="date" id="ccl-hasta" value="' + esc(liq.hasta) + '" ' + (edit ? '' : 'disabled') + ' onchange="CajaChica.datosGenerales()" class="mt-0.5 w-full border border-slate-300 rounded-lg px-2 py-1.5 font-normal"></label>'
      + '<label class="font-semibold text-slate-600">Observación general<input id="ccl-obs" value="' + esc(liq.observacion) + '" ' + (edit ? '' : 'disabled') + ' onchange="CajaChica.datosGenerales()" class="mt-0.5 w-full border border-slate-300 rounded-lg px-2 py-1.5 font-normal"></label></div>';

    // observaciones del jefe
    if (liq.estado === 'observada' || liq.estado === 'rechazada') {
      var a = liq.autorizacion || {};
      h += '<div class="bg-orange-50 border border-orange-300 rounded-xl p-3 text-xs text-orange-900"><b>' + (liq.estado === 'rechazada' ? 'Rechazada' : 'Observada') + ' por ' + esc(a.nombre) + ' el ' + fechaPeru((a.fecha || '').slice(0, 10)) + ':</b> ' + esc(a.obs) + '</div>';
    }

    // detalle
    h += '<div><h4 class="font-bold text-slate-800 text-sm mb-2">Detalle de gastos</h4>' + (edit ? formLinea(liq, fondo) : '') + tablaLineas(liq, fondo, edit) + '</div>';

    // cuadre y arqueo
    h += '<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">' + bloqueArqueo(liq, fondo, edit) + bloqueCuadre(liq, fondo, t, cu) + '</div>';

    // autorización
    h += bloqueAutorizacion(liq, fondo) + bloqueReembolso(liq, fondo);

    // historial
    if ((liq.historial || []).length) {
      h += '<details class="text-xs text-slate-600 no-print"><summary class="cursor-pointer font-semibold">Historial de la liquidación</summary><ul class="mt-2 space-y-0.5">'
        + liq.historial.slice().reverse().map(function (x) { return '<li>' + esc((x.fecha || '').replace('T', ' ').slice(0, 16)) + ' — ' + esc(x.usuario) + ': ' + esc(x.accion) + '</li>'; }).join('') + '</ul></details>';
    }
    return h + '</div>';
  }

  function formLinea(liq, fondo) {
    var l = ST.editLinea ? (liq.lineas.filter(function (x) { return x.id === ST.editLinea; })[0] || {}) : {};
    var td = l.tipoDoc || '01', d = l.destino || tipoDoc(td).dest;
    var opt = TIPOS_DOC.map(function (x) { return '<option value="' + x.c + '"' + (x.c === td ? ' selected' : '') + '>' + x.n + '</option>'; }).join('');
    var optD = Object.keys(DESTINOS).map(function (k) { return '<option value="' + k + '"' + (k === d ? ' selected' : '') + '>' + DESTINOS[k] + '</option>'; }).join('');
    var h = '<div class="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-3 no-print space-y-2"><p class="text-[11px] font-bold text-slate-700">' + (ST.editLinea ? 'Modificar gasto' : 'Agregar gasto') + '</p>'
      + '<div class="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">'
      + '<label class="text-[10px] font-semibold text-slate-600">Fecha<input type="date" id="ccn-fecha" value="' + esc(l.fecha || (hoy().indexOf(liq.periodo) === 0 ? hoy() : ultimoDia(liq.periodo))) + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600">Documento<select id="ccn-tipo" onchange="CajaChica.cambiaTipo()" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal">' + opt + '</select></label>'
      + '<label class="text-[10px] font-semibold text-slate-600">Serie<input id="ccn-serie" value="' + esc(l.serie || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal uppercase"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600">Número<input id="ccn-numero" value="' + esc(l.numero || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600">RUC / DNI<input id="ccn-ruc" value="' + esc(l.proveedorRuc || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600">Proveedor / razón social<input id="ccn-prov" value="' + esc(l.proveedorNombre || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600 md:col-span-2">Concepto<input id="ccn-concepto" value="' + esc(l.concepto || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600 md:col-span-2">Cuenta de gasto<input id="ccn-cuenta" list="cuenta-datalist" value="' + esc(l.cuentaGasto ? l.cuentaGasto + ' - ' + nombreCuenta(l.cuentaGasto) : '') + '" placeholder="ej. 63 / 6591" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600">Total S/<input type="number" step="0.01" id="ccn-total" value="' + esc(l.total != null ? l.total : '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600">IGV S/ <a href="javascript:void(0)" onclick="CajaChica.igvAuto()" class="text-indigo-600 underline">(18%)</a><input type="number" step="0.01" id="ccn-igv" value="' + esc(l.igv || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600 md:col-span-2">Destino<select id="ccn-destino" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal">' + optD + '</select></label>'
      + '<label class="text-[10px] font-semibold text-slate-600 md:col-span-2">Quién gastó<input id="ccn-benef" value="' + esc(l.beneficiario || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600 md:col-span-2">Motivo (solo sin comprobante válido)<input id="ccn-motivo" list="ccn-motivos" value="' + esc(l.motivo || MOTIVO_DEFAULT) + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600 md:col-span-3">Observación<input id="ccn-obs" value="' + esc(l.obs || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '<label class="text-[10px] font-semibold text-slate-600 md:col-span-3">Justificación (si excede un tope)<input id="ccn-just" value="' + esc(l.justificacion || '') + '" class="w-full border border-slate-300 rounded px-1.5 py-1 text-xs font-normal"></label>'
      + '</div><datalist id="ccn-motivos"><option value="' + MOTIVO_DEFAULT + '"></option><option value="Comprobante que no cumple el Reglamento de Comprobantes de Pago"></option><option value="Gasto no sustentado con comprobante de pago"></option></datalist>'
      + '<div class="flex flex-wrap gap-2"><button onclick="CajaChica.guardarLinea()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white">' + (ST.editLinea ? 'Guardar cambios' : 'Agregar gasto') + '</button>'
      + (ST.editLinea ? '<button onclick="CajaChica.cancelarLinea()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-200">Cancelar</button>' : '')
      + '<button onclick="CajaChica.plantilla()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300"><i class="fa-solid fa-download"></i> Plantilla Excel</button>'
      + '<label class="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300 cursor-pointer"><i class="fa-solid fa-file-excel text-emerald-600"></i> Importar gastos desde Excel<input type="file" accept=".xlsx,.xls,.csv" class="hidden" onchange="CajaChica.importar(event)"></label></div></div>';
    return h;
  }

  function tablaLineas(liq, fondo, edit) {
    if (!liq.lineas.length) return '<p class="text-xs text-slate-500">Aún no hay gastos en esta liquidación.</p>';
    var h = '<div class="overflow-x-auto"><table class="w-full text-[11px] border border-slate-200"><thead class="bg-slate-50 text-[10px] uppercase text-slate-500"><tr>'
      + '<th class="p-1.5 text-left">#</th><th class="p-1.5 text-left">Fecha</th><th class="p-1.5 text-left">Documento</th><th class="p-1.5 text-left">Proveedor</th><th class="p-1.5 text-left">Concepto</th><th class="p-1.5 text-left">Cuenta</th><th class="p-1.5 text-right">IGV</th><th class="p-1.5 text-right">Total</th><th class="p-1.5 text-left">Destino</th>' + (edit ? '<th class="p-1.5 no-print"></th>' : '') + '</tr></thead><tbody class="divide-y divide-slate-100">';
    liq.lineas.forEach(function (l, i) {
      var ex = excesosLinea(fondo, l), rep = docRepetido(l, liq, l.id), en02 = l.destino === 'compras' ? estaEn02(l) : null, marcas = '';
      if (ex.length) marcas += '<div class="text-[10px] ' + (l.justificacion ? 'text-amber-700' : 'text-rose-600 font-bold') + '">⚠ ' + esc(ex.join(' · ')) + (l.justificacion ? ' — Justificado: ' + esc(l.justificacion) : '') + '</div>';
      if (rep) marcas += '<div class="text-[10px] text-rose-600 font-bold">⚠ Este comprobante ya figura en la liquidación ' + esc(rep) + '</div>';
      if (l.destino === 'compras' && en02 === true) marcas += '<div class="text-[10px] text-emerald-700">✔ Registrada en 02</div>';
      if (l.destino === 'compras' && en02 === false) marcas += '<div class="text-[10px] text-amber-700">Falta registrarla en 02</div>';
      h += '<tr><td class="p-1.5">' + (i + 1) + '</td><td class="p-1.5 whitespace-nowrap">' + fechaPeru(l.fecha) + '</td><td class="p-1.5">' + esc(tipoDoc(l.tipoDoc).n) + '<br><span class="font-mono">' + esc((l.serie ? l.serie + '-' : '') + (l.numero || '')) + '</span></td>'
        + '<td class="p-1.5">' + esc(l.proveedorNombre) + '<br><span class="text-slate-500 font-mono">' + esc(l.proveedorRuc) + '</span></td><td class="p-1.5">' + esc(l.concepto) + (l.beneficiario ? '<br><span class="text-slate-500">Gastó: ' + esc(l.beneficiario) + '</span>' : '') + marcas + '</td>'
        + '<td class="p-1.5 font-mono">' + esc(l.cuentaGasto) + '</td><td class="p-1.5 text-right font-mono">' + fmt(l.igv || 0) + '</td><td class="p-1.5 text-right font-mono font-bold">' + fmt(l.total) + '</td><td class="p-1.5">' + esc(DESTINOS[l.destino]) + '</td>'
        + (edit ? '<td class="p-1.5 whitespace-nowrap no-print"><button onclick="CajaChica.editarLinea(\'' + esc(l.id) + '\')" class="text-indigo-600 mr-2"><i class="fa-solid fa-pen"></i></button><button onclick="CajaChica.borrarLinea(\'' + esc(l.id) + '\')" class="text-rose-600"><i class="fa-solid fa-trash"></i></button></td>' : '') + '</tr>';
    });
    var t = totales(liq);
    h += '</tbody><tfoot class="bg-slate-50 font-bold text-xs"><tr><td colspan="6" class="p-1.5 text-right">Total de la liquidación</td><td class="p-1.5 text-right font-mono">' + fmt(t.igv) + '</td><td class="p-1.5 text-right font-mono">' + fmt(t.total) + '</td><td colspan="' + (edit ? 2 : 1) + '"></td></tr></tfoot></table></div>';
    return h;
  }

  function bloqueArqueo(liq, fondo, edit) {
    var a = liq.arqueo || { conteo: {}, vales: 0 };
    var h = '<div class="border border-slate-200 rounded-xl p-3"><h4 class="font-bold text-slate-800 text-sm mb-2">Arqueo del efectivo</h4><div class="grid grid-cols-3 gap-2 text-[11px]">';
    BILLETES.concat(MONEDAS).forEach(function (d) {
      h += '<label class="font-semibold text-slate-600">' + (d >= 10 ? 'Billete S/ ' + d : 'Moneda S/ ' + d.toFixed(2)) + '<input type="number" min="0" step="1" data-cc-den="' + d + '" value="' + esc((a.conteo || {})[String(d)] || '') + '" ' + (edit ? '' : 'disabled') + ' onchange="CajaChica.guardarArqueo()" class="w-full border border-slate-300 rounded px-1.5 py-1 font-normal"></label>';
    });
    h += '</div><div class="grid grid-cols-2 gap-2 mt-2 text-[11px]"><label class="font-semibold text-slate-600">Vales / anticipos pendientes (S/)<input type="number" step="0.01" id="cca-vales" value="' + esc(a.vales || '') + '" ' + (edit ? '' : 'disabled') + ' onchange="CajaChica.guardarArqueo()" class="w-full border border-slate-300 rounded px-1.5 py-1 font-normal"></label>'
      + '<label class="font-semibold text-slate-600">Detalle de los vales<input id="cca-vales-det" value="' + esc(a.valesDetalle || '') + '" ' + (edit ? '' : 'disabled') + ' onchange="CajaChica.guardarArqueo()" class="w-full border border-slate-300 rounded px-1.5 py-1 font-normal"></label></div>'
      + '<p class="text-xs mt-2 font-bold">Efectivo contado: S/ ' + fmt(efectivoContado(liq)) + '</p></div>';
    return h;
  }
  function bloqueCuadre(liq, fondo, t, cu) {
    var exc = excesosLiq(fondo, liq), dif = cu.diferencia;
    var h = '<div class="border border-slate-200 rounded-xl p-3 text-xs space-y-1"><h4 class="font-bold text-slate-800 text-sm mb-2">Resumen y cuadre del fondo</h4>'
      + fila('Gastos con factura / honorarios (a 02)', t.compras) + fila('Gastos directos (boletas, tickets, movilidad)', t.directo) + fila('Gastos sin comprobante válido (65999)', t.reparado)
      + '<div class="border-t pt-1">' + fila('Total a reembolsar', t.total, true) + '</div>'
      + '<div class="border-t pt-1 mt-1">' + fila('Fondo asignado', num(fondo.monto)) + fila('(−) Efectivo contado', cu.efectivo) + fila('(−) Gastos por reembolsar', cu.gastos) + fila('(−) Vales pendientes', cu.vales)
      + '<div class="flex justify-between font-black ' + (Math.abs(dif) < 0.005 ? 'text-emerald-700' : 'text-rose-700') + '"><span>' + (Math.abs(dif) < 0.005 ? 'Cuadra' : (dif > 0 ? 'Faltante' : 'Sobrante')) + '</span><span class="font-mono">S/ ' + fmt(Math.abs(dif)) + '</span></div></div>';
    if (exc.length) h += '<div class="mt-2 text-[11px] text-rose-700 font-bold">' + exc.map(function (x) { return '⚠ ' + esc(x); }).join('<br>') + '</div>';
    if (requiereGerencia(fondo, liq)) h += '<div class="mt-2 text-[11px] text-amber-700 font-bold">Esta liquidación requiere además la aprobación de gerencia (desde S/ ' + fmt(fondo.topeGerencia) + ').</div>';
    return h + '</div>';
  }
  function fila(t, v, b) { return '<div class="flex justify-between ' + (b ? 'font-black text-sm' : '') + '"><span>' + t + '</span><span class="font-mono">S/ ' + fmt(v) + '</span></div>'; }

  // ---------- autorización ----------
  function bloqueAutorizacion(liq, fondo) {
    var h = '<div class="border border-slate-200 rounded-xl p-3 text-xs space-y-2"><h4 class="font-bold text-slate-800 text-sm">Elaboración y autorización</h4>';
    var el = liq.elaboradoPor, a = liq.autorizacion, g = liq.autorizacionGerencia, rg = requiereGerencia(fondo, liq);
    h += '<div class="grid grid-cols-1 md:grid-cols-3 gap-3">'
      + caja('Elaborado por (custodio)', el ? esc(el.nombre) + '<br><span class="text-slate-500">' + fechaPeru((el.fecha || '').slice(0, 10)) + '</span>' : '<span class="text-slate-400">Pendiente</span>')
      + caja('V°B° Jefe inmediato' + (fondo.jefe && fondo.jefe.nombre ? ' — ' + esc(fondo.jefe.nombre) : ''), textoAut(a))
      + caja('Aprobación de gerencia', rg ? textoAut(g) : '<span class="text-slate-400">No requerida por el monto</span>') + '</div>';
    if (liq.estado === 'borrador') {
      h += '<div class="no-print"><button onclick="CajaChica.presentar()" class="px-4 py-1.5 text-xs font-bold rounded-lg bg-amber-600 text-white"><i class="fa-solid fa-paper-plane"></i> Presentar para autorización</button></div>';
    }
    if (liq.estado === 'presentada') {
      h += '<div class="no-print space-y-2"><p class="text-[11px] text-slate-600">Autoriza dentro del sistema (con tu propio usuario) o registra la autorización dada en el formato físico firmado.</p>'
        + '<div class="flex flex-wrap gap-2">'
        + (!a || a.estado !== 'autorizado' ? '<button onclick="CajaChica.autorizarSistema(\'jefe\')" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white">Autorizar en el sistema (jefe)</button><button onclick="CajaChica.formFisico(\'jefe\')" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300">Registrar autorización física (jefe)</button>' : '')
        + (rg && a && a.estado === 'autorizado' && !(g && g.estado === 'autorizado') ? '<button onclick="CajaChica.autorizarSistema(\'gerencia\')" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white">Aprobar en el sistema (gerencia)</button><button onclick="CajaChica.formFisico(\'gerencia\')" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-300">Registrar aprobación física (gerencia)</button>' : '')
        + '<button onclick="CajaChica.observarRechazar(\'observada\')" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-orange-100 text-orange-800 border border-orange-300">Observar</button><button onclick="CajaChica.observarRechazar(\'rechazada\')" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-rose-100 text-rose-800 border border-rose-300">Rechazar</button></div>';
      if (ST.verFisico) h += formFisico(ST.verFisico, fondo);
      h += '</div>';
    }
    if (liq.estado === 'observada') h += '<div class="no-print"><button onclick="CajaChica.presentar()" class="px-4 py-1.5 text-xs font-bold rounded-lg bg-amber-600 text-white">Corregida: presentar de nuevo</button></div>';
    if (liq.estado === 'rechazada') h += '<div class="no-print"><button onclick="CajaChica.reabrir()" class="px-4 py-1.5 text-xs font-bold rounded-lg bg-slate-200">Reabrir como borrador</button> <button onclick="CajaChica.anular()" class="px-4 py-1.5 text-xs font-bold rounded-lg bg-rose-100 text-rose-800 border border-rose-300">Anular liquidación</button></div>';
    if (liq.estado === 'borrador' && (liq.lineas || []).length === 0) h += '<div class="no-print"><button onclick="CajaChica.anular()" class="px-3 py-1 text-[11px] font-bold rounded-lg bg-slate-200">Anular liquidación vacía</button></div>';
    return h + '</div>';
  }
  function caja(t, c) { return '<div class="border border-slate-200 rounded-lg p-2 min-h-[64px]"><p class="text-[10px] font-semibold text-slate-500 mb-1">' + t + '</p><div class="text-xs">' + c + '</div></div>'; }
  function textoAut(a) {
    if (!a) return '<span class="text-slate-400">Pendiente</span>';
    var col = a.estado === 'autorizado' ? 'text-emerald-700' : (a.estado === 'rechazada' ? 'text-rose-700' : 'text-orange-700');
    return '<b class="' + col + '">' + (a.estado === 'autorizado' ? 'Autorizado' : (a.estado === 'rechazada' ? 'Rechazado' : 'Observado')) + '</b> · ' + esc(a.nombre) + (a.cargo ? ' (' + esc(a.cargo) + ')' : '') + '<br><span class="text-slate-500">' + fechaPeru((a.fecha || '').slice(0, 10)) + ' · ' + (a.via === 'fisico' ? 'formato físico firmado' : 'en el sistema') + (a.obs ? ' · ' + esc(a.obs) : '') + '</span>' + (a.via === 'fisico' ? '<br><span class="text-slate-400">Registrado por ' + esc(a.registradoPor) + '</span>' : '');
  }
  function formFisico(rol, fondo) {
    var p = fondo[rol === 'gerencia' ? 'gerencia' : 'jefe'] || {};
    return '<div class="bg-slate-50 border border-slate-300 rounded-xl p-3 grid grid-cols-2 md:grid-cols-5 gap-2 items-end">'
      + inp('ccx-nombre', 'Nombre de quien firmó', p.nombre) + inp('ccx-cargo', 'Cargo', p.cargo)
      + '<label class="block text-[11px] font-semibold text-slate-600">Fecha de la firma<input type="date" id="ccx-fecha" value="' + hoy() + '" class="mt-0.5 w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-normal"></label>'
      + inp('ccx-obs', 'Observaciones / dónde se archiva el formato', '')
      + '<button onclick="CajaChica.guardarFisico(\'' + rol + '\')" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white">Registrar autorización</button></div>';
  }

  // ---------- reembolso ----------
  function bloqueReembolso(liq, fondo) {
    var r = liq.reembolso;
    if (liq.estado === 'reembolsada' && r) {
      return '<div class="border border-emerald-300 bg-emerald-50 rounded-xl p-3 text-xs"><h4 class="font-bold text-emerald-800 text-sm mb-1">Reembolso registrado</h4>'
        + 'S/ ' + fmt(r.monto) + ' el ' + fechaPeru(r.fecha) + ' · ' + esc(r.forma) + ' · cuenta ' + esc(r.cuentaPago) + (r.nOperacion ? ' · N° ' + esc(r.nOperacion) : '')
        + '<br><span class="text-emerald-700">Generó el movimiento N° ' + String(r.movimientoId).padStart(4, '0') + ' en Caja y Bancos (' + esc(formatPeriodoLabel(r.periodoMov)) + ')'
        + (totales(liq).reparado > 0 ? ' y ' + liq.lineas.filter(function (x) { return x.destino === 'reparado'; }).length + ' fila(s) en Gastos Reparados del 04' : '') + '.</span>'
        + '<div class="mt-2 no-print"><button onclick="CajaChica.anularReembolso()" class="px-3 py-1 text-[11px] font-bold rounded-lg bg-white border border-rose-300 text-rose-700">Anular reembolso</button></div></div>';
    }
    if (liq.estado !== 'autorizada') return '';
    var h = '<div class="border border-sky-300 bg-sky-50 rounded-xl p-3 text-xs no-print"><h4 class="font-bold text-sky-900 text-sm mb-2">Registrar el reembolso (S/ ' + fmt(totales(liq).total) + ')</h4>'
      + '<div class="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">'
      + '<label class="font-semibold text-slate-600">Fecha<input type="date" id="ccr-fecha" value="' + hoy() + '" class="w-full border border-slate-300 rounded px-1.5 py-1 font-normal"></label>'
      + '<label class="font-semibold text-slate-600">Forma de pago<select id="ccr-forma" class="w-full border border-slate-300 rounded px-1.5 py-1 font-normal"><option>Transferencia</option><option>Cheque</option><option>Efectivo</option></select></label>'
      + inp('ccr-cuenta', 'Cuenta de salida', fondo.cuentaReembolso || '1041') + inp('ccr-nop', 'N° de operación / cheque', '')
      + '<button onclick="CajaChica.reembolsar()" class="px-3 py-1.5 text-xs font-bold rounded-lg bg-sky-700 text-white">Registrar reembolso</button></div>'
      + '<p class="text-[11px] text-slate-600 mt-2">Genera un solo egreso en Caja y Bancos por el total, y envía las líneas sin comprobante a Gastos Reparados (04). Los gastos con factura se pagan contra la cuenta 4212 con referencia a cada factura: deben estar registrados en 02.</p></div>';
    return h;
  }

  // ---------- acciones sobre la liquidación ----------
  function datosGenerales() {
    var liq = liqActual(); if (!liq || bloqueada(liq)) return;
    liq.fecha = val('ccl-fecha') || liq.fecha; liq.desde = val('ccl-desde') || liq.desde; liq.hasta = val('ccl-hasta') || liq.hasta; liq.observacion = val('ccl-obs');
    guardar(liq.periodo);
  }
  function guardarArqueo() {
    var liq = liqActual(); if (!liq || bloqueada(liq)) return;
    var conteo = {};
    document.querySelectorAll('[data-cc-den]').forEach(function (e) { var n = parseInt(e.value, 10); if (n > 0) conteo[e.getAttribute('data-cc-den')] = n; });
    liq.arqueo = { conteo: conteo, vales: R2(num(val('cca-vales'))), valesDetalle: val('cca-vales-det') };
    guardar(liq.periodo).then(render);
  }
  function cambiaTipo() {
    var t = tipoDoc(val('ccn-tipo')); var d = $('ccn-destino'); if (d) d.value = t.dest;
  }
  function igvAuto() {
    var tot = num(val('ccn-total')); if (!(tot > 0)) return; $('ccn-igv').value = R2(tot - tot / 1.18).toFixed(2);
  }

  function leerLinea(liq) {
    var tipo = val('ccn-tipo'), destino = val('ccn-destino'), total = R2(num(val('ccn-total'))), fecha = val('ccn-fecha');
    var cuenta = destino === 'reparado' ? '65999' : cuentaDe(val('ccn-cuenta'));
    if (!fecha || fecha.indexOf(liq.periodo) !== 0) return { error: 'La fecha del gasto debe estar dentro del periodo de la liquidación (' + formatPeriodoLabel(liq.periodo) + '). Una liquidación no mezcla meses.' };
    if (!(total > 0)) return { error: 'Indica el total del gasto.' };
    if (!val('ccn-concepto')) return { error: 'Escribe el concepto del gasto.' };
    if (destino === 'compras' && !(tipo === '01' || tipo === '02')) return { error: 'Solo las facturas y los recibos por honorarios van al Registro de Compras. Cambia el destino.' };
    if (destino !== 'reparado') {
      if (!cuenta) return { error: 'Indica la cuenta de gasto.' };
      if (!existeCuenta(cuenta)) return { error: 'La cuenta ' + cuenta + ' no existe en el catálogo.' };
    } else if (!existeCuenta('65999')) {
      try { asegurarCuentaGastoReparado(); } catch (e) {}
    }
    var igv = destino === 'compras' && tipo === '01' ? R2(num(val('ccn-igv'))) : 0;
    if (igv < 0 || igv >= total) return { error: 'El IGV no es válido.' };
    var ruc = val('ccn-ruc').replace(/\D/g, '');
    if ((tipo === '01' || tipo === '02') && ruc.length !== 11) return { error: 'La factura o el recibo por honorarios necesita el RUC del proveedor (11 dígitos).' };
    if ((tipo === '01' || tipo === '02' || tipo === '03') && !(val('ccn-serie') && val('ccn-numero'))) return { error: 'Indica la serie y el número del comprobante.' };
    return { linea: { tipoDoc: tipo, serie: val('ccn-serie').toUpperCase(), numero: val('ccn-numero'), proveedorRuc: ruc, proveedorNombre: val('ccn-prov'), fecha: fecha, concepto: val('ccn-concepto'), cuentaGasto: cuenta, total: total, igv: igv, destino: destino, beneficiario: val('ccn-benef'), motivo: destino === 'reparado' ? (val('ccn-motivo') || MOTIVO_DEFAULT) : '', obs: val('ccn-obs'), justificacion: val('ccn-just') } };
  }
  async function guardarLinea() {
    var liq = liqActual(); if (!liq || bloqueada(liq)) return;
    var r = leerLinea(liq); if (r.error) { aviso(r.error, 'error'); return; }
    var fondo = fondoDe(liq.fondoId), l = r.linea;
    var rep = docRepetido(l, liq, ST.editLinea);
    if (rep) { aviso('Ese comprobante ya está registrado en la liquidación ' + rep + '. No se puede duplicar.', 'error'); return; }
    var ex = excesosLinea(fondo, l);
    if (ex.length && fondo.bloquearExceso && !l.justificacion) { aviso('El gasto excede un tope de la política (' + ex.join('; ') + '). Escribe la justificación para guardarlo.', 'error'); return; }
    if (ST.editLinea) {
      var o = liq.lineas.filter(function (x) { return x.id === ST.editLinea; })[0]; if (o) Object.assign(o, l);
      pasoHist(liq, 'Gasto modificado: ' + l.concepto);
    } else {
      l.id = 'ln' + Date.now() + Math.floor(Math.random() * 1000); liq.lineas.push(l); pasoHist(liq, 'Gasto agregado: ' + l.concepto + ' S/ ' + fmt(l.total));
    }
    ST.editLinea = null;
    await guardar(liq.periodo); render();
    aviso(ex.length ? 'Gasto guardado, pero excede un tope: ' + ex.join('; ') : 'Gasto guardado.', ex.length ? 'error' : 'success');
  }
  function editarLinea(id) { ST.editLinea = id; render(); var e = $('ccn-concepto'); if (e) e.scrollIntoView({ block: 'center' }); }
  function cancelarLinea() { ST.editLinea = null; render(); }
  async function borrarLinea(id) {
    var liq = liqActual(); if (!liq || bloqueada(liq)) return;
    if (!confirm('¿Quitar este gasto de la liquidación?')) return;
    var l = liq.lineas.filter(function (x) { return x.id === id; })[0];
    liq.lineas = liq.lineas.filter(function (x) { return x.id !== id; });
    pasoHist(liq, 'Gasto quitado: ' + (l ? l.concepto : '')); await guardar(liq.periodo); render();
  }

  async function presentar() {
    var liq = liqActual(); if (!liq) return; var fondo = fondoDe(liq.fondoId);
    if (!liq.lineas.length) { aviso('Agrega al menos un gasto antes de presentar.', 'error'); return; }
    if (efectivoContado(liq) <= 0 && !confirm('No registraste el arqueo del efectivo. ¿Presentar de todos modos?')) return;
    var cu = cuadre(liq, fondo);
    if (Math.abs(cu.diferencia) >= 0.005 && !confirm('El fondo no cuadra: ' + (cu.diferencia > 0 ? 'faltante' : 'sobrante') + ' de S/ ' + fmt(Math.abs(cu.diferencia)) + '. ¿Presentar igualmente?')) return;
    var sinJust = liq.lineas.filter(function (l) { return excesosLinea(fondo, l).length && !l.justificacion; });
    if (sinJust.length && fondo.bloquearExceso) { aviso('Hay gastos que exceden un tope y no tienen justificación.', 'error'); return; }
    liq.estado = 'presentada'; liq.elaboradoPor = quien(); liq.autorizacion = null; liq.autorizacionGerencia = null;
    pasoHist(liq, 'Presentada para autorización (S/ ' + fmt(totales(liq).total) + ')'); bit('presentar', 'Liquidación ' + liq.numero);
    await guardar(liq.periodo); refrescarTodo(); aviso('Liquidación presentada. Ahora la autoriza el jefe inmediato.');
  }

  function cerrarSiCompleta(liq, fondo) {
    var a = liq.autorizacion, g = liq.autorizacionGerencia;
    if (a && a.estado === 'autorizado' && (!requiereGerencia(fondo, liq) || (g && g.estado === 'autorizado'))) { liq.estado = 'autorizada'; pasoHist(liq, 'Autorizada para reembolso'); }
  }
  async function autorizarSistema(rol) {
    var liq = liqActual(); if (!liq || liq.estado !== 'presentada') return; var fondo = fondoDe(liq.fondoId);
    var p = fondo[rol === 'gerencia' ? 'gerencia' : 'jefe'] || {}, yo = quien();
    if (mismaPersona(yo, liq.elaboradoPor)) { aviso('Quien elabora la liquidación no puede autorizarla.', 'error'); return; }
    if (p.email && ST.usuario && ST.usuario.email !== p.email) { aviso('Este fondo exige que autorice el usuario ' + p.email + '. Si firmó en el formato físico, usa "Registrar autorización física".', 'error'); return; }
    if (p.email && !ST.usuario) { aviso('No se pudo verificar tu usuario. Inténtalo de nuevo o registra la autorización física.', 'error'); return; }
    var obs = prompt('Observación (opcional):', '') || '';
    var reg = { via: 'sistema', estado: 'autorizado', nombre: yo.nombre || p.nombre, cargo: p.cargo || '', userId: yo.userId, email: yo.email, fecha: yo.fecha, obs: obs };
    if (rol === 'gerencia') liq.autorizacionGerencia = reg; else liq.autorizacion = reg;
    pasoHist(liq, (rol === 'gerencia' ? 'Aprobación de gerencia' : 'V°B° del jefe inmediato') + ' en el sistema'); bit('autorizar', 'Liquidación ' + liq.numero + ' (' + rol + ', sistema)');
    cerrarSiCompleta(liq, fondo); await guardar(liq.periodo); refrescarTodo();
  }
  function formFisicoAbrir(rol) { ST.verFisico = rol; render(); }
  async function guardarFisico(rol) {
    var liq = liqActual(); if (!liq || liq.estado !== 'presentada') return; var fondo = fondoDe(liq.fondoId), yo = quien();
    if (mismaPersona(yo, liq.elaboradoPor)) { aviso('Quien elabora la liquidación no puede registrar su autorización.', 'error'); return; }
    var nombre = val('ccx-nombre'); if (!nombre) { aviso('Indica el nombre de quien firmó.', 'error'); return; }
    var f = val('ccx-fecha') || hoy();
    var reg = { via: 'fisico', estado: 'autorizado', nombre: nombre, cargo: val('ccx-cargo'), fecha: f + 'T12:00:00', obs: val('ccx-obs'), registradoPor: yo.nombre, registradoEl: yo.fecha };
    if (rol === 'gerencia') liq.autorizacionGerencia = reg; else liq.autorizacion = reg;
    ST.verFisico = null; pasoHist(liq, (rol === 'gerencia' ? 'Aprobación de gerencia' : 'V°B° del jefe inmediato') + ' registrada desde el formato físico (' + nombre + ')'); bit('autorizar', 'Liquidación ' + liq.numero + ' (' + rol + ', formato físico)');
    cerrarSiCompleta(liq, fondo); await guardar(liq.periodo); refrescarTodo();
  }
  async function observarRechazar(estado) {
    var liq = liqActual(); if (!liq || liq.estado !== 'presentada') return; var fondo = fondoDe(liq.fondoId), yo = quien();
    if (mismaPersona(yo, liq.elaboradoPor)) { aviso('Quien elabora la liquidación no puede observarla ni rechazarla.', 'error'); return; }
    var motivo = prompt('Motivo (obligatorio):', ''); if (!motivo || !motivo.trim()) { aviso('Debes indicar el motivo.', 'error'); return; }
    var p = fondo.jefe || {};
    liq.autorizacion = { via: 'sistema', estado: estado, nombre: yo.nombre || p.nombre, cargo: p.cargo || '', userId: yo.userId, email: yo.email, fecha: yo.fecha, obs: motivo.trim() };
    liq.autorizacionGerencia = null; liq.estado = estado;
    pasoHist(liq, (estado === 'observada' ? 'Observada: ' : 'Rechazada: ') + motivo.trim()); bit(estado === 'observada' ? 'observar' : 'rechazar', 'Liquidación ' + liq.numero + ' — ' + motivo.trim());
    await guardar(liq.periodo); refrescarTodo();
  }
  async function reabrir() {
    var liq = liqActual(); if (!liq || liq.estado !== 'rechazada') return;
    liq.estado = 'borrador'; liq.autorizacion = null; liq.autorizacionGerencia = null; pasoHist(liq, 'Reabierta como borrador'); await guardar(liq.periodo); refrescarTodo();
  }
  async function anular() {
    var liq = liqActual(); if (!liq) return; if (!['borrador', 'rechazada', 'observada'].includes(liq.estado)) { aviso('Solo se anulan liquidaciones sin autorizar.', 'error'); return; }
    if (!confirm('¿Anular la liquidación ' + liq.numero + '? Quedará en el historial como anulada y sus comprobantes se podrán usar en otra liquidación.')) return;
    liq.estado = 'anulada'; pasoHist(liq, 'Liquidación anulada'); bit('anular', 'Liquidación ' + liq.numero); ST.liqId = null; await guardar(liq.periodo); refrescarTodo();
  }

  async function reembolsar() {
    var liq = liqActual(); if (!liq || liq.estado !== 'autorizada') return; var fondo = fondoDe(liq.fondoId);
    var fecha = val('ccr-fecha'), cuenta = cuentaDe(val('ccr-cuenta')), forma = val('ccr-forma');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) { aviso('Fecha no válida.', 'error'); return; }
    if (fecha < liq.fecha) { aviso('El reembolso no puede ser anterior a la fecha de la liquidación.', 'error'); return; }
    if (!cuenta || !existeCuenta(cuenta)) { aviso('La cuenta de salida no existe en el catálogo.', 'error'); return; }
    var t = totales(liq), per = fecha.slice(0, 7);
    if (t.reparado > 0 && !existeCuenta('65999')) { try { asegurarCuentaGastoReparado(); } catch (e) {} }
    var faltan = liq.lineas.filter(function (l) { return l.destino === 'compras' && estaEn02(l) === false; });
    if (faltan.length && !confirm(faltan.length + ' factura(s) aún no figuran en 02 (Registro de Compras). El pago a la cuenta 4212 quedará sin su provisión hasta que las registres en 02. ¿Continuar?')) return;
    if (fecha.slice(0, 7) !== liq.periodo && !confirm('El reembolso cae en otro mes que la liquidación. El gasto queda en el mes de los comprobantes y la salida de efectivo en el mes del pago. ¿Continuar?')) return;
    datosPeriodo(per);
    var lista = per === config.periodoActivo ? movimientos : periodsData[per].movimientos;
    var id = lista.length ? Math.max.apply(null, lista.map(function (x) { return x.id; })) + 1 : 1;
    var cp = existeCuenta('4212') ? '4212' : '421', lineas = [], porCuenta = {};
    liq.lineas.forEach(function (l) {
      if (l.destino === 'compras') lineas.push({ cuenta: cp, cc: '', debe: R2(l.total), haber: 0, facturaRefSerie: l.serie, facturaRefNumero: l.numero, facturaRefRuc: l.proveedorRuc });
      else if (l.destino === 'directo') porCuenta[l.cuentaGasto] = R2((porCuenta[l.cuentaGasto] || 0) + R2(l.total));
    });
    Object.keys(porCuenta).forEach(function (c) { lineas.push({ cuenta: c, cc: fondo.area || '', debe: porCuenta[c], haber: 0 }); });
    if (t.reparado > 0) lineas.push({ cuenta: '65999', cc: '', debe: t.reparado, haber: 0 });
    lineas.push({ cuenta: cuenta, cc: '', debe: 0, haber: t.total });
    lista.push({ id: id, fecha: fecha, tipo: 'Egreso', categoria: 'Caja Chica', concepto: 'Reembolso de caja chica ' + liq.numero + ' — ' + fondo.nombre, lineas: lineas, prestamo: null, pagoPrestamo: null, moneda: 'PEN', tipoCambio: 1, totalMonedaOriginal: null, origenCarga: 'cajachica', cajaChica: { tipo: 'reembolso', liquidacionId: liq.id, numero: liq.numero, reparado: t.reparado, cuentaPago: cuenta }, registradoPor: nombreUsuario() || 'Sin identificar', fechaRegistro: new Date().toISOString() });
    liq.reembolso = { fecha: fecha, forma: forma, cuentaPago: cuenta, nOperacion: val('ccr-nop'), monto: t.total, movimientoId: id, periodoMov: per, registradoPor: nombreUsuario() || 'Sin identificar' };
    liq.estado = 'reembolsada'; pasoHist(liq, 'Reembolso registrado: S/ ' + fmt(t.total) + ' (movimiento N° ' + String(id).padStart(4, '0') + ')'); bit('reembolsar', 'Liquidación ' + liq.numero + ' — S/ ' + fmt(t.total));
    await guardar(liq.periodo); if (per !== liq.periodo) await guardar(per);
    refrescarTodo(); aviso('Reembolso registrado: egreso en 03' + (t.reparado > 0 ? ' y gastos reparados enviados al 04' : '') + '.');
  }
  async function anularReembolso() {
    var liq = liqActual(); if (!liq || liq.estado !== 'reembolsada' || !liq.reembolso) return;
    if (!confirm('¿Anular el reembolso? Se quita el egreso de Caja y Bancos (queda en la Papelera) y los gastos reparados dejan de enviarse al 04 en la próxima sincronización. La liquidación vuelve a "Autorizada".')) return;
    var r = liq.reembolso, per = r.periodoMov; datosPeriodo(per);
    var lista = per === config.periodoActivo ? movimientos : periodsData[per].movimientos;
    var mov = lista.filter(function (x) { return x.id === r.movimientoId; })[0];
    if (mov) {
      var sale = lista.filter(function (x) { return x.id !== r.movimientoId; });
      if (per === config.periodoActivo) movimientos = sale; else periodsData[per].movimientos = sale;
      papeleraMovimientos.push(Object.assign({}, mov, { periodoOrigen: per, eliminadoPor: nombreUsuario() || 'Sin identificar', fechaEliminacion: new Date().toISOString() }));
    }
    liq.reembolso = null; liq.estado = 'autorizada'; pasoHist(liq, 'Reembolso anulado'); bit('anular', 'Reembolso de ' + liq.numero);
    await guardar(liq.periodo); if (per !== liq.periodo) await guardar(per); refrescarTodo();
  }

  // ---------- impresión del formato ----------
  function imprimir() {
    var liq = liqActual(); if (!liq) return; var fondo = fondoDe(liq.fondoId), t = totales(liq), cu = cuadre(liq, fondo), a = liq.autorizacion, g = liq.autorizacionGerencia, el = liq.elaboradoPor;
    var rg = requiereGerencia(fondo, liq);
    var filas = liq.lineas.map(function (l, i) { return '<tr><td>' + (i + 1) + '</td><td>' + fechaPeru(l.fecha) + '</td><td>' + esc(tipoDoc(l.tipoDoc).n) + '</td><td>' + esc((l.serie ? l.serie + '-' : '') + l.numero) + '</td><td>' + esc(l.proveedorRuc) + '</td><td>' + esc(l.proveedorNombre) + '</td><td>' + esc(l.concepto) + '</td><td>' + esc(l.cuentaGasto) + '</td><td>' + esc({ compras: '02', directo: 'Directo', reparado: '65999' }[l.destino]) + '</td><td class="r">' + fmt(l.igv || 0) + '</td><td class="r">' + fmt(l.total) + '</td></tr>'; }).join('');
    var firma = function (t1, reg, p) { return '<div class="firma"><div class="linea"></div><b>' + t1 + '</b><br>' + esc((reg && reg.nombre) || (p && p.nombre) || '') + '<br><span>' + esc((reg && reg.cargo) || (p && p.cargo) || '') + '</span><br><span>' + (reg ? 'Fecha: ' + fechaPeru((reg.fecha || '').slice(0, 10)) + (reg.via === 'sistema' ? ' (autorizado en el sistema)' : '') : 'Fecha: ____ / ____ / ________') + '</span></div>'; };
    var html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Liquidación ' + esc(liq.numero) + '</title><style>'
      + 'body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#111;margin:18px}h1{font-size:15px;margin:0}h2{font-size:12px;margin:14px 0 4px;border-bottom:1px solid #333}table{width:100%;border-collapse:collapse}th,td{border:1px solid #888;padding:3px 4px;text-align:left}th{background:#eee;font-size:10px}td.r,th.r{text-align:right}.cab td{border:none;padding:1px 4px}.firmas{display:flex;gap:18px;margin-top:46px}.firma{flex:1;text-align:center;font-size:10px}.linea{border-top:1px solid #000;margin-bottom:4px}.tot td{font-weight:bold}.obs{border:1px solid #888;min-height:34px;padding:4px;margin-top:4px}@media print{button{display:none}}'
      + '</style></head><body><button onclick="window.print()" style="float:right;padding:6px 12px">Imprimir / Guardar como PDF</button>'
      + '<h1>LIQUIDACIÓN DE CAJA CHICA / FONDO FIJO N° ' + esc(liq.numero) + '</h1>'
      + '<table class="cab"><tr><td><b>Empresa:</b> ' + esc(config.razonSocial || config.nombreComercial) + '</td><td><b>RUC:</b> ' + esc(config.ruc) + '</td><td><b>Fecha de liquidación:</b> ' + fechaPeru(liq.fecha) + '</td></tr>'
      + '<tr><td><b>Fondo:</b> ' + esc(fondo.nombre) + ' (cuenta ' + esc(fondo.cuenta) + ')</td><td><b>Área / C. costo:</b> ' + esc(fondo.area) + '</td><td><b>Gastos del</b> ' + fechaPeru(liq.desde) + ' <b>al</b> ' + fechaPeru(liq.hasta) + '</td></tr>'
      + '<tr><td><b>Custodio:</b> ' + esc(fondo.custodio.nombre) + ' (DNI ' + esc(fondo.custodio.dni) + ')</td><td><b>Cargo:</b> ' + esc(fondo.custodio.cargo) + '</td><td><b>Fondo asignado:</b> S/ ' + fmt(fondo.monto) + '</td></tr></table>'
      + '<h2>Detalle de gastos</h2><table><thead><tr><th>#</th><th>Fecha</th><th>Documento</th><th>Serie-N°</th><th>RUC/DNI</th><th>Proveedor</th><th>Concepto</th><th>Cuenta</th><th>Destino</th><th class="r">IGV</th><th class="r">Total S/</th></tr></thead><tbody>' + filas + '</tbody><tfoot><tr class="tot"><td colspan="9" style="text-align:right">TOTAL</td><td class="r">' + fmt(t.igv) + '</td><td class="r">' + fmt(t.total) + '</td></tr></tfoot></table>'
      + '<div style="display:flex;gap:16px"><div style="flex:1"><h2>Resumen por destino</h2><table><tr><td>Facturas / honorarios (Registro de Compras 02)</td><td class="r">' + fmt(t.compras) + '</td></tr><tr><td>Gastos directos (boletas, tickets, movilidad)</td><td class="r">' + fmt(t.directo) + '</td></tr><tr><td>Sin comprobante válido (Gastos Reparados 65999)</td><td class="r">' + fmt(t.reparado) + '</td></tr><tr class="tot"><td>Total a reembolsar</td><td class="r">' + fmt(t.total) + '</td></tr></table></div>'
      + '<div style="flex:1"><h2>Arqueo y cuadre del fondo</h2><table><tr><td>Fondo asignado</td><td class="r">' + fmt(fondo.monto) + '</td></tr><tr><td>Efectivo contado</td><td class="r">' + fmt(cu.efectivo) + '</td></tr><tr><td>Gastos por reembolsar</td><td class="r">' + fmt(cu.gastos) + '</td></tr><tr><td>Vales pendientes' + (liq.arqueo && liq.arqueo.valesDetalle ? ' (' + esc(liq.arqueo.valesDetalle) + ')' : '') + '</td><td class="r">' + fmt(cu.vales) + '</td></tr><tr class="tot"><td>' + (Math.abs(cu.diferencia) < 0.005 ? 'Cuadra' : (cu.diferencia > 0 ? 'Faltante' : 'Sobrante')) + '</td><td class="r">' + fmt(Math.abs(cu.diferencia)) + '</td></tr></table></div></div>'
      + (liq.observacion ? '<h2>Observación del custodio</h2><div class="obs">' + esc(liq.observacion) + '</div>' : '')
      + '<h2>Observaciones del jefe inmediato</h2><div class="obs">' + esc(a && a.obs || '') + '</div>'
      + '<div class="firmas">' + firma('Elaborado por (custodio)', el, fondo.custodio) + firma('V°B° Jefe inmediato', a && a.estado === 'autorizado' ? a : null, fondo.jefe) + (rg ? firma('Aprobado — Gerencia', g && g.estado === 'autorizado' ? g : null, fondo.gerencia) : '') + firma('Contabilidad / Tesorería', liq.reembolso ? { nombre: liq.reembolso.registradoPor, fecha: liq.reembolso.fecha } : null, null) + '</div>'
      + '<p style="margin-top:12px;font-size:10px">Reembolso: ' + (liq.reembolso ? fechaPeru(liq.reembolso.fecha) + ' — ' + esc(liq.reembolso.forma) + ' — cuenta ' + esc(liq.reembolso.cuentaPago) + (liq.reembolso.nOperacion ? ' — N° ' + esc(liq.reembolso.nOperacion) : '') : 'Forma: ☐ Transferencia ☐ Cheque ☐ Efectivo   N° operación: ______________   Fecha: ____ / ____ / ________') + '</p></body></html>';
    var w = window.open('', '_blank'); if (!w) { aviso('El navegador bloqueó la ventana. Permite ventanas emergentes para imprimir.', 'error'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  // ---------- importación masiva desde Excel ----------
  var COLS = ['Fecha', 'Tipo de documento', 'Serie', 'Número', 'RUC o DNI', 'Proveedor', 'Concepto', 'Cuenta de gasto', 'Total', 'IGV', 'Destino', 'Quién gastó', 'Motivo'];
  function plantilla() {
    if (typeof XLSX === 'undefined') { aviso('No se cargó la librería de Excel.', 'error'); return; }
    var wb = XLSX.utils.book_new();
    var ws = XLSX.utils.aoa_to_sheet([COLS, ['2026-12-03', 'Factura', 'F001', '123', '20123456789', 'Ferretería Demo SAC', 'Útiles de limpieza', '6561', 118, 18, 'compras', 'Juan Pérez', ''], ['2026-12-04', 'Recibo simple', '', '45', '', 'Bodega', 'Agua para oficina', '', 10, 0, 'reparado', 'Ana Ruiz', 'Sin comprobante de pago']]);
    XLSX.utils.book_append_sheet(wb, ws, 'Gastos'); XLSX.writeFile(wb, 'Plantilla_Liquidacion_Caja_Chica.xlsx');
  }
  function tipoDesdeTexto(s) {
    var n = norm(s); if (!n) return '';
    for (var i = 0; i < TIPOS_DOC.length; i++) if (norm(TIPOS_DOC[i].c) === n || norm(TIPOS_DOC[i].n) === n) return TIPOS_DOC[i].c;
    if (n.indexOf('factura') >= 0) return '01'; if (n.indexOf('honorario') >= 0) return '02'; if (n.indexOf('boleta') >= 0) return '03'; if (n.indexOf('ticket') >= 0) return '12'; if (n.indexOf('movilidad') >= 0) return 'MOV'; if (n.indexOf('vale') >= 0 || n.indexOf('recibo') >= 0) return '00'; if (n.indexOf('declaracion') >= 0) return 'DJ'; return 'NA';
  }
  function fechaDesdeCelda(v) {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === 'number' && typeof XLSX !== 'undefined') { var d = XLSX.SSF.parse_date_code(v); if (d) return d.y + '-' + String(d.m).padStart(2, '0') + '-' + String(d.d).padStart(2, '0'); }
    var s = String(v || '').trim(), m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
  }
  function importar(ev) {
    var liq = liqActual(), file = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!liq || bloqueada(liq) || !file) return;
    if (typeof XLSX === 'undefined') { aviso('No se cargó la librería de Excel.', 'error'); return; }
    var fondo = fondoDe(liq.fondoId), rd = new FileReader();
    rd.onload = async function () {
      try {
        var wb = XLSX.read(rd.result, { type: 'array', cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]], filas = XLSX.utils.sheet_to_json(ws, { defval: '' });
        var ok = 0, errores = [], dup = 0;
        filas.forEach(function (f, i) {
          var g = {}; Object.keys(f).forEach(function (k) { g[norm(k)] = f[k]; });
          var fecha = fechaDesdeCelda(g.fecha), tipo = tipoDesdeTexto(g.tipodedocumento || g.documento || g.tipo), total = R2(num(g.total)), n = i + 2;
          if (!fecha || fecha.indexOf(liq.periodo) !== 0) { errores.push('Fila ' + n + ': la fecha no está dentro de ' + formatPeriodoLabel(liq.periodo)); return; }
          if (!(total > 0)) { errores.push('Fila ' + n + ': total no válido'); return; }
          if (!String(g.concepto || '').trim()) { errores.push('Fila ' + n + ': falta el concepto'); return; }
          tipo = tipo || 'NA';
          var dest = String(g.destino || '').toLowerCase(); dest = DESTINOS[dest] ? dest : tipoDoc(tipo).dest;
          if (dest === 'compras' && !(tipo === '01' || tipo === '02')) dest = tipoDoc(tipo).dest;
          var cuenta = dest === 'reparado' ? '65999' : cuentaDe(String(g.cuentadegasto || g.cuenta || ''));
          if (dest !== 'reparado' && (!cuenta || !existeCuenta(cuenta))) { errores.push('Fila ' + n + ': cuenta de gasto no válida'); return; }
          var ruc = String(g.rucodni || g.ruc || '').replace(/\D/g, '');
          if ((tipo === '01' || tipo === '02') && ruc.length !== 11) { errores.push('Fila ' + n + ': la factura necesita RUC de 11 dígitos'); return; }
          var igv = dest === 'compras' && tipo === '01' ? R2(num(g.igv)) : 0;
          var l = { id: 'ln' + Date.now() + '_' + i, tipoDoc: tipo, serie: String(g.serie || '').toUpperCase().trim(), numero: String(g.numero || '').trim(), proveedorRuc: ruc, proveedorNombre: String(g.proveedor || '').trim(), fecha: fecha, concepto: String(g.concepto).trim(), cuentaGasto: cuenta, total: total, igv: igv, destino: dest, beneficiario: String(g.quiengasto || '').trim(), motivo: dest === 'reparado' ? (String(g.motivo || '').trim() || MOTIVO_DEFAULT) : '', obs: '', justificacion: '' };
          if (docRepetido(l, liq, null)) { dup++; return; }
          liq.lineas.push(l); ok++;
        });
        pasoHist(liq, 'Importación desde Excel: ' + ok + ' gasto(s)'); await guardar(liq.periodo); render();
        var msg = 'Importados: ' + ok + '. Duplicados omitidos: ' + dup + '. Con error: ' + errores.length + '.';
        if (errores.length) (window.mpsAlerta || window.alert.bind(window))(msg + '\n\n' + errores.slice(0, 15).join('\n') + (errores.length > 15 ? '\n…' : ''));
        aviso(msg, errores.length ? 'error' : 'success');
      } catch (e) { console.error(e); aviso('No se pudo leer el archivo de Excel.', 'error'); }
    };
    rd.readAsArrayBuffer(file);
  }

  // ---------- alertas (se suman al panel de Alertas de 03) ----------
  function reglasAlertas() {
    function dias(a, b) { return Math.floor((new Date(b) - new Date(a)) / 86400000); }
    return [
      { key: 'cc_exceso_tope', evaluar: function () {
        var out = [];
        todasLasLiqs().forEach(function (x) {
          if (['anulada', 'rechazada'].indexOf(x.liq.estado) >= 0) return; var fondo = fondoDe(x.liq.fondoId);
          (x.liq.lineas || []).forEach(function (l) {
            var ex = excesosLinea(fondo, l); if (!ex.length || l.justificacion) return;
            out.push({ id: 'cc_exceso_tope__' + x.per + '__' + x.liq.id + '_' + l.id, regla: 'cc_exceso_tope', periodo: x.per, recordId: 'cc:' + x.liq.id, titulo: 'Caja chica: gasto que excede un tope sin justificar', detalle: x.liq.numero + ' — "' + l.concepto + '" S/ ' + fmt(l.total) + ': ' + ex.join('; '), severidad: 'alta' });
          });
          excesosLiq(fondo, x.liq).forEach(function (m, i) { out.push({ id: 'cc_exceso_liq__' + x.per + '__' + x.liq.id + '_' + i, regla: 'cc_exceso_tope', periodo: x.per, recordId: 'cc:' + x.liq.id, titulo: 'Caja chica: la liquidación excede un tope', detalle: x.liq.numero + ' — ' + m, severidad: 'alta' }); });
        });
        return out;
      } },
      { key: 'cc_consumo', evaluar: function () {
        var out = [];
        cfg().fondos.forEach(function (f) {
          var pct = num(f.monto) > 0 ? pendientes(f) / num(f.monto) * 100 : 0;
          if (num(f.pctAlerta) > 0 && pct >= num(f.pctAlerta)) {
            var abiertas = todasLasLiqs().filter(function (x) { return x.liq.fondoId === f.id && ['borrador', 'presentada', 'observada', 'autorizada'].indexOf(x.liq.estado) >= 0; });
            var ult = abiertas.length ? abiertas[abiertas.length - 1] : null;
            out.push({ id: 'cc_consumo__' + f.id + '__' + (ult ? ult.liq.id : 'sin'), regla: 'cc_consumo', periodo: ult ? ult.per : config.periodoActivo, recordId: ult ? 'cc:' + ult.liq.id : 'cc:', titulo: 'Caja chica: el fondo está casi consumido', detalle: f.nombre + ' — ' + Math.round(pct) + '% del fondo en gastos por reembolsar. Presenta la liquidación.', severidad: 'media' });
          }
        });
        return out;
      } },
      { key: 'cc_plazo', evaluar: function () {
        var out = [], hoyS = hoy();
        cfg().fondos.forEach(function (f) {
          if (!(num(f.diasMax) > 0) || pendientes(f) <= 0) return;
          var base = ultimaLiqReembolsada(f); if (!base) return;
          var d = dias(base, hoyS);
          if (d > num(f.diasMax)) out.push({ id: 'cc_plazo__' + f.id + '__' + base, regla: 'cc_plazo', periodo: config.periodoActivo, recordId: 'cc:', titulo: 'Caja chica: pasó el plazo para liquidar', detalle: f.nombre + ' — van ' + d + ' días desde el último reembolso (máximo ' + f.diasMax + ') y hay gastos pendientes.', severidad: 'media' });
        });
        return out;
      } },
      { key: 'cc_en_02', evaluar: function () {
        var out = [];
        todasLasLiqs().forEach(function (x) {
          if (x.liq.estado !== 'autorizada' && x.liq.estado !== 'reembolsada') return;
          var falta = (x.liq.lineas || []).filter(function (l) { return l.destino === 'compras' && estaEn02(l) === false; });
          if (falta.length) out.push({ id: 'cc_en_02__' + x.per + '__' + x.liq.id + '__' + falta.length, regla: 'cc_en_02', periodo: x.per, recordId: 'cc:' + x.liq.id, titulo: 'Caja chica: facturas que faltan registrar en 02', detalle: x.liq.numero + ' — ' + falta.length + ' factura(s) por S/ ' + fmt(falta.reduce(function (s, l) { return s + l.total; }, 0)) + ' no figuran en el Registro de Compras.', severidad: 'media' });
        });
        return out;
      } },
      { key: 'cc_arqueo', evaluar: function () {
        var out = [];
        todasLasLiqs().forEach(function (x) {
          if (['presentada', 'autorizada', 'reembolsada'].indexOf(x.liq.estado) < 0) return; var fondo = fondoDe(x.liq.fondoId); if (!fondo) return;
          var cu = cuadre(x.liq, fondo);
          if (Math.abs(cu.diferencia) >= 0.005) out.push({ id: 'cc_arqueo__' + x.per + '__' + x.liq.id, regla: 'cc_arqueo', periodo: x.per, recordId: 'cc:' + x.liq.id, titulo: 'Caja chica: el fondo no cuadra', detalle: x.liq.numero + ' — ' + (cu.diferencia > 0 ? 'faltante' : 'sobrante') + ' de S/ ' + fmt(Math.abs(cu.diferencia)) + ' en el arqueo.', severidad: 'alta' });
        });
        return out;
      } }
    ];
  }
  function instalarAlertas() {
    try {
      if (typeof REGLAS_ALERTAS !== 'undefined' && !REGLAS_ALERTAS.some(function (r) { return r.key === 'cc_exceso_tope'; })) reglasAlertas().forEach(function (r) { REGLAS_ALERTAS.push(r); });
      var orig = global.irAMovimientoDeAlerta;
      if (typeof orig === 'function' && !orig._cc) {
        var nueva = function (periodo, recordId) {
          if (String(recordId).indexOf('cc:') !== 0) return orig.apply(this, arguments);
          var id = String(recordId).slice(3);
          var ir = function () { switchTab('cajachica'); if (id) { ST.liqId = id; render(); } };
          if (config.periodoActivo !== periodo) { if (!periodsData[periodo]) { aviso('Ese periodo ya no está disponible.', 'error'); return; } switchPeriod(periodo).then(ir); } else ir();
        };
        nueva._cc = true; global.irAMovimientoDeAlerta = nueva;
      }
      actualizarBadgeAlertas();
    } catch (e) { console.warn('Caja Chica: no se pudieron instalar las alertas', e); }
  }

  global.CajaChica = {
    render: render, nuevoFondo: function () { ST.verConfig = true; ST.nuevo = true; render(); },
    configurar: function () { ST.verConfig = true; ST.nuevo = false; render(); }, cerrarConfig: function () { ST.verConfig = false; ST.nuevo = false; render(); },
    elegirFondo: function (id) { ST.fondoId = id; ST.liqId = null; render(); }, guardarFondo: guardarFondo, moverFondo: moverFondo,
    nuevaLiquidacion: nuevaLiquidacion, abrir: abrir, datosGenerales: datosGenerales, guardarArqueo: guardarArqueo,
    cambiaTipo: cambiaTipo, igvAuto: igvAuto, guardarLinea: guardarLinea, editarLinea: editarLinea, cancelarLinea: cancelarLinea, borrarLinea: borrarLinea,
    presentar: presentar, autorizarSistema: autorizarSistema, formFisico: formFisicoAbrir, guardarFisico: guardarFisico, observarRechazar: observarRechazar, reabrir: reabrir, anular: anular,
    reembolsar: reembolsar, anularReembolso: anularReembolso, imprimir: imprimir, plantilla: plantilla, importar: importar,
    _ST: ST
  };

  function iniciar() { cargarUsuario(); instalarAlertas(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(iniciar, 800); }); else setTimeout(iniciar, 800);
})(window);
