/* MYPECAR PLUS — Datos de ejemplo COHERENTES (2026-12-01)
 *
 * Una empresa nueva no se muestra en blanco con ceros: cada módulo vacío se llena, SOLO EN LA PANTALLA, con la historia de una
 * misma empresa ficticia (comercializadora de abarrotes, 3 meses): lo que se vende en 01 sale del inventario de 09, lo que se
 * compra en 02 entra a 09, los cobros y pagos van a 03, la planilla (05) y la depreciación (06) llegan al 04, y 07/08 reportan
 * exactamente esas mismas cifras. Los datos (mypecar-demo-datos.js) se generaron EJECUTANDO el código real de cada módulo
 * (ver herramientas/generar-datos-demo/), así que los asientos y totales son los que el sistema calcularía de verdad.
 *
 * Garantía: los datos de ejemplo NUNCA se guardan. Cada registro lleva esDemo:true y mypecar-sync.js los descarta antes de escribir
 * en el equipo o en la nube. Quitarlos = recargar la página: no se borra nada de la base de datos porque nunca estuvieron en ella.
 *
 * Cuándo aparecen: (a) empresa recién creada en este equipo (mypecar-sync marca mpdemo_<empresa>=on) o (b) el usuario pulsa
 * «Cargar datos de ejemplo» en Ajustes (o se lo pide al Asistente). Solo en los módulos que están vacíos.
 */
(function () {
  'use strict';
  if (window.__mypecarDemo) return;
  window.__mypecarDemo = true;

  const m = decodeURIComponent(location.pathname).match(/108 (0\d)/);
  const MOD = m ? m[1] : null;
  if (!MOD) return;

  const empresaId = () => { try { return window.MypecarSync && MypecarSync.empresas && MypecarSync.empresas.activaId(); } catch (e) { return null; } };
  const clave = () => 'mpdemo_' + empresaId();
  const estado = () => { try { return localStorage.getItem(clave()); } catch (e) { return null; } };
  const g = n => { try { return (0, eval)('typeof ' + n) !== 'undefined' ? (0, eval)(n) : undefined; } catch (e) { return undefined; } };
  const llamar = async n => { try { if ((0, eval)('typeof ' + n) === 'function') return await (0, eval)(n)(); } catch (e) { console.warn('demo:', n, e && e.message); } };

  // ------------------------------------------------------------ fechas: 3 meses que terminan en el periodo activo
  function limaHoy() { return new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Lima' })); }
  const ym = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  function desplazar(per, delta) { const y = +per.slice(0, 4), mo = +per.slice(5) - 1 + delta; const d = new Date(y, mo, 1); return ym(d); }
  function ultimoDia(per) { return new Date(+per.slice(0, 4), +per.slice(5), 0).getDate(); }
  function contexto() {
    let ancla = null; try { const c = g('config'); if (c && c.periodoActivo) ancla = c.periodoActivo; } catch (e) {}
    if (window.__MPDEMO_ANCLA) ancla = window.__MPDEMO_ANCLA; // (solo para pruebas)
    const hoy = limaHoy(); const mesHoy = ym(hoy);
    if (!ancla) ancla = mesHoy;
    const per = [desplazar(ancla, -2), desplazar(ancla, -1), ancla];
    // En el mes en curso no hay movimientos "del futuro": los días se comprimen hasta hoy (nunca fechas posteriores a hoy).
    const tope = ancla === mesHoy ? Math.max(hoy.getDate(), 1) : 28;
    const hoyIso = hoy.getFullYear() + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-' + String(hoy.getDate()).padStart(2, '0');
    return { ancla, per, tope, esMesActual: ancla === mesHoy, hoyIso, ahora: new Date().toISOString() };
  }
  function etiqueta(p) { try { const f = g('formatPeriodoLabel'); if (typeof f === 'function') return f(p); } catch (e) {} return p; }

  // Convierte los tokens de fecha del archivo de datos (@k|DD, @k|fin, @k, @now, __Lk__) en fechas reales y marca cada registro como ejemplo.
  function convertir(v, cx) {
    if (Array.isArray(v)) return v.map(x => convertir(x, cx));
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = convertir(v[k], cx); return o; }
    if (typeof v === 'string') {
      let t = /^@(-?\d+)\|(\d\d|fin)$/.exec(v);
      if (t) {
        const p = desplazar(cx.per[0], +t[1]); let dia = t[2] === 'fin' ? ultimoDia(p) : +t[2];
        if (+t[1] === 2 && cx.esMesActual) dia = Math.min(dia, cx.tope, ultimoDia(p));
        return p + '-' + String(dia).padStart(2, '0');
      }
      t = /^@(-?\d+)$/.exec(v); if (t) return desplazar(cx.per[0], +t[1]);
      if (v === '@now') return cx.ahora;
      return v.replace(/__L(\d)__/g, (_, i) => etiqueta(cx.per[+i]));
    }
    return v;
  }
  const marcar = lista => { (lista || []).forEach(x => { if (x && typeof x === 'object') x.esDemo = true; }); return lista; };

  let DATOS = null;
  function cargarDatos() {
    return new Promise((ok, mal) => {
      if (window.__MPDEMO_DATOS) return ok(window.__MPDEMO_DATOS);
      const s = document.createElement('script'); s.src = 'mypecar-demo-datos.js'; s.onload = () => ok(window.__MPDEMO_DATOS); s.onerror = () => mal(new Error('No se pudieron cargar los datos de ejemplo'));
      document.head.appendChild(s);
    });
  }

  // ------------------------------------------------------------ por módulo: ¿está vacío? y cómo se llena (solo en memoria)
  const hay = (arr) => Array.isArray(arr) && arr.length > 0;
  const hayEnPeriodos = (campo) => { const pd = g('periodsData'); return !!pd && Object.values(pd).some(p => p && hay(p[campo])); };
  const vacios = {
    // "Vacío" = sin MOVIMIENTOS (ventas, compras, asientos…). Tener ya un cliente, un proveedor o un producto guardado no cuenta como datos.
    '01': () => !hay(g('sales')) && !hayEnPeriodos('sales'),
    '02': () => !hay(g('purchases')) && !hayEnPeriodos('purchases'),
    '03': () => !hay(g('movimientos')) && !hayEnPeriodos('movimientos'),
    '04': () => !hay(g('asientos')) && !hayEnPeriodos('asientos'),
    '05': () => !hay(g('trabajadores')) && !hay(g('contratos')),
    '06': () => !hay(g('activos')),
    '07': () => !g('ventasImport') && !g('comprasImport') && !g('diarioImport') && !g('cajaImport'),
    '08': () => !g('ventasImport') && !g('comprasImport') && !g('diarioImport'),
    '09': () => !hay(g('stockMovimientos'))
  };
  const IDS_TRAB = new Set();
  window.__mpDemoTrab = IDS_TRAB; // mypecar-sync.js descarta también las filas de planilla de trabajadores de ejemplo

  // Pone los registros de cada mes en su periodo; el periodo activo usa la lista "viva" del módulo.
  function repartirPorMes(campo, porMes, cx, viva, extra) {
    const pd = g('periodsData');
    cx.per.forEach((p, k) => {
      const lista = marcar(convertir(porMes[k] || [], cx));
      if (k === 2 && viva) { lista.forEach(x => viva.push(x)); }
      else if (pd) { pd[p] = pd[p] || Object.assign({ [campo]: [] }, extra || {}); pd[p][campo] = (pd[p][campo] || []).concat(lista); }
      if (k === 2 && viva && pd) { pd[p] = pd[p] || Object.assign({ [campo]: viva }, extra || {}); pd[p][campo] = viva; } // el periodo activo comparte la lista viva del módulo, como en el guardado real
    });
  }
  const stockDe = (D, cx, origen) => marcar(convertir(D.stockMovs.filter(s => s.origen === origen), cx));

  const sembradores = {
    '01': async (D, cx) => {
      const c = g('config'); c.productos = (c.productos || []).concat(marcar(D.productos.map(x => ({ ...x }))));
      g('clientes').push(...marcar(D.clientes.map(x => ({ ...x }))));
      // Las ventas de ejemplo usan las categorías de venta que ya tenga la empresa (ej. Salón/Delivery), para que los totales por categoría no salgan en cero.
      const tvs = (c.tiposVenta || []); const tv0 = tvs.length ? tvs[0].codigo : 'TIENDA';
      const ventasEj = D.sales.map(mes => (mes || []).map(v => (v && !tvs.some(t => t.codigo === v.tipoVenta)) ? { ...v, tipoVenta: tv0 } : v));
      repartirPorMes('sales', ventasEj, cx, g('sales'), { lineasManuales: [] });
      g('stockMovimientos').push(...stockDe(D, cx, 'venta'));
      for (const f of ['renderPeriodSelectors', 'syncConfigUI', 'updateCalculations', 'renderRegistro', 'renderClientes', 'renderProductosConfig', 'updateDashboard']) await llamar(f);
    },
    '02': async (D, cx) => {
      const c = g('config'); c.productos = (c.productos || []).concat(marcar(D.productos.map(x => ({ ...x }))));
      g('proveedores').push(...marcar(D.proveedores.map(x => ({ ...x }))));
      repartirPorMes('purchases', D.purchases, cx, g('purchases'), { lineasManuales: [] });
      g('stockMovimientos').push(...stockDe(D, cx, 'compra'));
      for (const f of ['renderPeriodSelectors', 'syncConfigUI', 'updateCalculations', 'renderRegistro', 'renderProveedores', 'renderProductosConfig', 'updateDashboard']) await llamar(f);
    },
    '03': async (D, cx) => {
      repartirPorMes('movimientos', [0, 1, 2].map(k => D.movimientos.filter(mv => String(mv.fecha).startsWith('@' + k + '|'))), cx, g('movimientos'));
      for (const f of ['renderPeriodSelectors', 'syncConfigUI', 'updateCalculations', 'renderRegistro', 'updateDashboard']) await llamar(f);
    },
    '04': async (D, cx) => {
      repartirPorMes('asientos', D.asientos, cx, g('asientos'));
      const ex = g('existenciasPorPeriodo'); if (ex && D.existencias) Object.keys(D.existencias).forEach(k => { const p = convertir(k, cx); ex[p] = Object.assign({}, D.existencias[k], { esDemo: true }); });
      for (const f of ['renderPeriodSelectors', 'syncConfigUI', 'renderAll']) await llamar(f);
    },
    '05': async (D, cx) => {
      marcar(D.trabajadores).forEach(t => IDS_TRAB.add(t.id));
      g('trabajadores').push(...convertir(marcar(D.trabajadores.map(x => ({ ...x }))), cx)); g('contratos').push(...convertir(marcar(D.contratos.map(x => ({ ...x }))), cx));
      for (const f of ['poblarSelectoresPeriodo', 'syncConfigUI', 'updateDashboard', 'renderFicha', 'renderTrabajadores', 'renderContratos']) await llamar(f);
    },
    '06': async (D, cx) => {
      g('activos').push(...convertir(marcar(D.activos.map(x => ({ ...x }))), cx));
      for (const f of ['poblarSelectorPeriodo', 'renderAll', 'updateDashboard']) await llamar(f);
    },
    '09': async (D, cx) => {
      const c = g('config'); c.productos = (c.productos || []).concat(marcar(D.productos.map(x => ({ ...x }))));
      g('stockMovimientos').push(...marcar(convertir(D.stockMovs.map(x => ({ ...x })), cx)));
      for (const f of ['syncConfigUI', 'renderDashboard', 'renderKardex', 'renderProductos', 'renderAlertas', 'renderAll']) await llamar(f);
    },
    '07': async (D, cx) => { await importar(D, cx); for (const f of ['actualizarEstadoImportacion', 'poblarSelectoresPeriodo', 'poblarSelectorPeriodoCxC', 'poblarSelectorPeriodoCxP', 'poblarPeriodosDJM', 'poblarAniosDJ']) await llamar(f); },
    '08': async (D, cx) => { await importar(D, cx); for (const f of ['actualizarEstadoImportacion', 'poblarSelectorPeriodoAuditoria']) await llamar(f); }
  };
  async function importar(D, cx) {
    const c0 = g('config') || g('appConfig') || {};
    const cfg = { razonSocial: c0.razonSocial || 'MI EMPRESA (EJEMPLO)', nombreComercial: c0.nombreComercial || 'Mi empresa', ruc: c0.ruc || '', igvRate: 0.18, periodoActivo: cx.ancla, tiposVenta: [], productos: [], puntosVenta: [] };
    const base = () => ({ generadoEl: cx.ahora, config: cfg, customAccounts: [], esDemo: true });
    const porMes = (campo, arr) => { const o = {}; cx.per.forEach((p, k) => { o[p] = { [campo]: convertir(arr[k] || [], cx) }; }); return o; };
    const ex = {}; if (D.existencias) Object.keys(D.existencias).forEach(k => { ex[convertir(k, cx)] = D.existencias[k]; });
    const asig = (n, o) => (0, eval)(n + ' = ' + JSON.stringify(o));
    asig('ventasImport', { ...base(), tipo: 'ventas', periodsData: porMes('sales', D.sales), clientes: convertir(D.clientes, cx) });
    asig('comprasImport', { ...base(), tipo: 'compras', version: 2, periodsData: porMes('purchases', D.purchases), proveedores: convertir(D.proveedores, cx) });
    asig('diarioImport', { ...base(), tipo: 'diario', periodsData: porMes('asientos', D.asientos), existenciasPorPeriodo: ex });
    if (MOD === '07') {
      const movsMes = [0, 1, 2].map(k => D.movimientos.filter(mv => String(mv.fecha).startsWith('@' + k + '|')));
      const pagosFacturas = []; // pagos a proveedores con la factura que cancelan (03 los publica así para 07 Cuentas por pagar)
      movsMes.forEach((lista, k) => convertir(lista, cx).forEach(mv => (mv.lineas || []).forEach(l => { if (l.facturaRefNumero && l.debe > 0) pagosFacturas.push({ fecha: mv.fecha, periodo: cx.per[k], movimientoId: mv.id, cuenta: l.cuenta, serie: String(l.facturaRefSerie || '').toUpperCase(), numero: String(l.facturaRefNumero), ruc: String(l.facturaRefRuc || ''), monto: l.debe }); })));
      asig('cajaImport', { ...base(), tipo: 'cajabancos', version: 1, periodsData: porMes('movimientos', movsMes), prestamos: [], pagosFacturas });
    }
  }

  // ------------------------------------------------------------ aviso con "Quitar datos de ejemplo" y tarjeta en Ajustes
  function hayDemoEnMemoria() {
    try {
      if (MOD === '07' || MOD === '08') { const v = g('ventasImport'); return !!(v && v.esDemo); }
      const nombres = { '01': ['sales', 'clientes'], '02': ['purchases', 'proveedores'], '03': ['movimientos'], '04': ['asientos'], '05': ['trabajadores'], '06': ['activos'], '09': ['stockMovimientos'] }[MOD] || [];
      return nombres.some(n => (g(n) || []).some(x => x && x.esDemo === true));
    } catch (e) { return false; }
  }
  function pintarAviso() {
    let b = document.getElementById('mpdemo-aviso');
    if (!hayDemoEnMemoria()) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('div'); b.id = 'mpdemo-aviso'; b.setAttribute('role', 'status');
    b.style.cssText = 'position:sticky;top:0;z-index:9500;background:#fef3c7;border-bottom:2px solid #f59e0b;color:#78350f;padding:8px 14px;font:600 13px/1.35 system-ui,sans-serif;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;text-align:center';
    b.innerHTML = '<span>🎓 Estás viendo <b>datos de ejemplo</b> de una empresa ficticia, iguales en los 9 módulos, para que explores el sistema. No se guardan ni afectan tu contabilidad.</span>';
    const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Quitar datos de ejemplo';
    btn.style.cssText = 'background:#b45309;color:#fff;border:0;border-radius:8px;padding:7px 12px;font:700 13px system-ui,sans-serif;cursor:pointer';
    btn.onclick = quitar; b.appendChild(btn);
    document.body.insertBefore(b, document.body.firstChild);
  }
  // Tarjeta en Ajustes: cargar o quitar los datos de ejemplo
  function pintarTarjetaAjustes() {
    const cont = document.getElementById('tab-settings') || document.getElementById('tab-ajustes'); if (!cont) return;
    let t = document.getElementById('mpdemo-ajustes');
    const demo = hayDemoEnMemoria(); let vacio = false; try { vacio = vacios[MOD](); } catch (e) {}
    const modo = demo ? 'quitar' : (vacio ? 'cargar' : 'ocupado');
    if (t && t.getAttribute('data-modo') === modo) return;
    if (!t) { t = document.createElement('div'); t.id = 'mpdemo-ajustes'; t.style.cssText = 'background:#fffbeb;border:1px solid #fde68a;border-radius:14px;padding:14px 16px;margin-bottom:16px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap'; cont.insertBefore(t, cont.firstChild); }
    t.setAttribute('data-modo', modo);
    const txt = modo === 'quitar' ? '<b>Datos de ejemplo cargados.</b> Es una empresa ficticia (comercializadora de abarrotes, 3 meses), igual en los 9 módulos. No se guarda nada de esto.'
      : modo === 'cargar' ? '<b>Datos de ejemplo.</b> Este módulo está vacío. Puedes ver cómo se vería una empresa trabajando (ventas, compras, caja, planilla, inventario…). Solo se muestra en pantalla: no se guarda ni afecta tu contabilidad, y se quita con un clic.'
      : '<b>Datos de ejemplo.</b> Solo se pueden cargar en un módulo sin movimientos; este módulo ya tiene tus ventas, compras, asientos u otros registros.';
    t.innerHTML = '<div style="font:500 13.5px/1.45 system-ui,sans-serif;color:#78350f;flex:1 1 260px">🎓 ' + txt + '</div>';
    if (modo !== 'ocupado') {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = modo === 'quitar' ? 'Quitar datos de ejemplo' : 'Cargar datos de ejemplo';
      b.style.cssText = 'background:' + (modo === 'quitar' ? '#b45309' : '#16a34a') + ';color:#fff;border:0;border-radius:10px;padding:10px 14px;font:800 13.5px system-ui,sans-serif;cursor:pointer';
      b.onclick = modo === 'quitar' ? quitar : activar; t.appendChild(b);
    }
  }
  function quitar() { try { localStorage.setItem(clave(), 'quitado'); } catch (e) {} location.reload(); }
  function activar() { try { localStorage.setItem(clave(), 'on'); } catch (e) {} location.reload(); }

  // ------------------------------------------------------------ arranque
  async function intentar(veces) {
    if (!empresaId()) return;
    if (g('config') === undefined && MOD !== '07' && MOD !== '08') { if (veces < 12) setTimeout(() => intentar(veces + 1), 1500); return; }
    pintarTarjetaAjustes();
    if (estado() !== 'on') { setInterval(pintarTarjetaAjustes, 3000); return; }
    if (hayDemoEnMemoria()) { pintarAviso(); setInterval(() => { pintarAviso(); pintarTarjetaAjustes(); }, 3000); return; }
    try {
      if (!vacios[MOD]()) { setInterval(pintarTarjetaAjustes, 3000); return; }
      DATOS = await cargarDatos();
      await sembradores[MOD](DATOS, contexto());
      window.__mpDemoSembrado = true;
      pintarAviso(); pintarTarjetaAjustes();
      setInterval(() => { pintarAviso(); pintarTarjetaAjustes(); }, 3000);
    } catch (e) { console.warn('Datos de ejemplo: no se pudieron cargar:', e); }
  }
  window.MypecarDemo = { activar, quitar, activo: () => estado() === 'on', hayDatosDeEjemplo: hayDemoEnMemoria, moduloVacio: () => { try { return vacios[MOD](); } catch (e) { return false; } } };
  window.addEventListener('load', () => setTimeout(() => intentar(0), 6500));
})();
