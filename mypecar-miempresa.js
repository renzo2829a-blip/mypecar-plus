/* MYPECAR PLUS — «Mi empresa» (H-10, 2026-12-09)
 *
 * Una sola pantalla para la configuración de la empresa:
 *  1) Datos de la empresa (razón social, nombre comercial, RUC y logo). Se guardan UNA vez en la ficha
 *     oficial de la empresa (Supabase: tabla empresas y empresa_logo) y cada módulo los copia solo al
 *     abrir. En el Ajustes de cada módulo esos campos quedan de solo lectura, con un botón a «Mi empresa».
 *     Solo el dueño (owner) puede cambiarlos; los demás los ven.
 *  2) Estado de la configuración de cada módulo: qué falta configurar, en qué periodo está cada uno y un
 *     botón para ir directo a su Ajustes. Los parámetros técnicos de cada módulo (tasas, AFP, CIF, etc.)
 *     siguen en su módulo, porque están amarrados a su cálculo.
 *
 * Si este archivo falta o falla, cada módulo funciona igual que antes.
 */
(function () {
  'use strict';
  if (window.MypecarMiEmpresa) return;

  var LOGO_QUITADO = 'data:image/none;'; // marca: el dueño quitó el logo → los módulos también lo quitan
  var MODULOS = [
    { n: '01', app: 'ventas', nombre: 'Ventas', archivo: '108 01 Registro de Ventas Mypecar Plus.html', clave: 'vendepollo_config', ajustes: 'settings' },
    { n: '02', app: 'compras', nombre: 'Compras', archivo: '108 02 Registro de Compras Mypecar Plus.html', clave: 'comprapollo_config', ajustes: 'settings' },
    { n: '03', app: 'caja', nombre: 'Caja y Bancos', archivo: '108 03 Libro de Caja y Bancos Mypecar Plus.html', clave: 'cajabancos_config', ajustes: 'settings' },
    { n: '04', app: 'diario', nombre: 'Libro Diario', archivo: '108 04 Libro Diario Mypecar Plus.html', clave: 'libro_diario_config', ajustes: 'settings' },
    { n: '05', app: 'personal', nombre: 'Personal', archivo: '108 05 Personal Mypecar Plus.html', clave: 'personal_config', ajustes: 'settings' },
    { n: '06', app: 'activos', nombre: 'Activos Fijos', archivo: '108 06 Activos Fijos Mypecar Plus.html', clave: 'activos_config', ajustes: 'settings' },
    { n: '07', app: 'reportes', nombre: 'Reportes', archivo: '108 07 Reportes Mypecar Plus.html', clave: 'reportes_app_config', ajustes: 'ajustes' },
    { n: '08', app: 'auditoria', nombre: 'Auditoría', archivo: '108 08 Auditoria Mypecar Plus.html', clave: 'auditoria_app_config', ajustes: 'ajustes' },
    { n: '09', app: 'inventario', nombre: 'Inventario', archivo: '108 09 Inventario Mypecar Plus.html', clave: 'inventario_config', ajustes: 'settings' },
    { n: '10', app: 'produccion', nombre: 'Producción', archivo: '108 10 Produccion Mypecar Plus.html', clave: 'produccion_config', ajustes: 'settings' }
  ];
  var REGIMEN = { rg: 'Régimen General', rmt: 'Régimen MYPE Tributario', rer: 'Régimen Especial', nrus: 'Nuevo RUS' };

  var URL_SB = 'https://byucdwgerwpoqicklycf.supabase.co';
  var CLAVE_SB = 'sb_publishable_hmEycJi0F0OoEn9cE6S_aA_XS60thr8';
  function S() { return window.MypecarSync; }
  var clientePropio = null;
  // En los módulos se usa el cliente de mypecar-sync.js; en la pantalla de Módulos (donde sync no se
  // inicializa) se crea uno propio con la misma sesión guardada, como hace el tablero de inicio.
  function cliente() {
    try { var c = S() && S().obtenerClienteSupabase && S().obtenerClienteSupabase(); if (c) return c; } catch (e) {}
    try {
      if (!clientePropio && window.supabase && window.supabase.createClient) clientePropio = window.supabase.createClient(URL_SB, CLAVE_SB, { auth: { persistSession: true, autoRefreshToken: true } });
    } catch (e) {}
    return clientePropio;
  }
  function empresaId() {
    try { var a = S() && S().empresas && S().empresas.activaId(); if (a) return a; } catch (e) {}
    try { var raw = localStorage.getItem('mypecar_empresa_activa'); if (!raw) return null; try { return JSON.parse(raw) || null; } catch (e) { return raw; } } catch (e) { return null; }
  }
  async function esOwner(id) {
    var r = await cliente().rpc('soy_owner_de_empresa', { p_empresa_id: id });
    return !r.error && !!r.data;
  }
  async function tieneAcceso(id, app) {
    try { var r = await cliente().rpc('usuario_tiene_acceso_app', { p_empresa_id: id, p_app: app }); return r.error ? true : !!r.data; } catch (e) { return true; }
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function aviso(t) { if (typeof window.mpsAlerta === 'function') return window.mpsAlerta(t); console.warn(t); return Promise.resolve(); }
  function moduloActual() {
    var ruta = location.pathname; try { ruta = decodeURIComponent(ruta); } catch (e) {}
    var m = /108\s*(\d\d)/.exec(ruta); return m ? m[1] : '';
  }
  function rucValido(ruc) {
    if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false;
    var f = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2], s = 0;
    for (var i = 0; i < 10; i++) s += Number(ruc[i]) * f[i];
    var d = 11 - (s % 11); if (d === 10) d = 0; if (d === 11) d = 1;
    return d === Number(ruc[10]);
  }

  // ------------------------------------------------------------------ datos oficiales
  async function leerOficial() {
    var id = empresaId(), sb = cliente();
    if (!id || !sb) return null;
    var rd = await sb.from('empresas').select('ruc, razon_social, nombre_comercial').eq('id', id).single();
    if (rd.error) throw rd.error;
    var datos = { ruc: rd.data.ruc, razonSocial: rd.data.razon_social, nombreComercial: rd.data.nombre_comercial };
    var logo = null;
    try {
      var r = await sb.from('empresa_logo').select('logo').eq('empresa_id', id).maybeSingle();
      if (!r.error && r.data) logo = r.data.logo;
    } catch (e) { /* sin logo central */ }
    return { ruc: datos.ruc || '', razonSocial: datos.razonSocial || '', nombreComercial: datos.nombreComercial || '', logo: logo };
  }

  async function guardarOficial(d) {
    var id = empresaId(), sb = cliente();
    if (!id || !sb) throw new Error('Sin conexión con la nube.');
    var r = await sb.from('empresas').update({ ruc: d.ruc, razon_social: d.razonSocial, nombre_comercial: d.nombreComercial }).eq('id', id).select('id');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error('Solo el dueño de la empresa puede cambiar estos datos.');
    if (d.logo !== undefined) {
      var r2 = await sb.from('empresa_logo').upsert([{ empresa_id: id, logo: d.logo || LOGO_QUITADO, actualizado_en: new Date().toISOString() }], { onConflict: 'empresa_id' });
      if (r2.error) throw r2.error;
    }
    try { localStorage.setItem('mypecar_empresa_activa_nombre', JSON.stringify(d.nombreComercial || d.razonSocial)); } catch (e) {}
    try { localStorage.setItem('mps_mi_empresa_cambio', String(Date.now())); } catch (e) {} // avisa a otras pestañas
  }

  // ------------------------------------------------------------------ copiar a este módulo
  function moduloDeEstaPagina() { var n = moduloActual(); for (var i = 0; i < MODULOS.length; i++) if (MODULOS[i].n === n) return MODULOS[i]; return null; }
  function configDelModulo() { try { /* global config */ return (typeof config !== 'undefined' && config && typeof config === 'object') ? config : null; } catch (e) { return null; } }

  var aplicando = false;
  async function aplicarAlModulo() {
    var mod = moduloDeEstaPagina();
    if (!mod || mod.n === '07' || mod.n === '08' || aplicando) return false;
    var cfg = configDelModulo(); if (!cfg) return false;
    aplicando = true;
    try {
      var of = await leerOficial(); if (!of || !of.ruc) return false;
      var cambio = false;
      [['ruc', of.ruc], ['razonSocial', of.razonSocial], ['nombreComercial', of.nombreComercial]].forEach(function (p) {
        if (p[1] && String(cfg[p[0]] || '') !== p[1]) { cfg[p[0]] = p[1]; cambio = true; }
      });
      if (of.logo === LOGO_QUITADO) { if (cfg.logoBase64) { cfg.logoBase64 = ''; cambio = true; } }
      else if (of.logo && cfg.logoBase64 !== of.logo) { cfg.logoBase64 = of.logo; cambio = true; }
      if (cambio) {
        await S().storageSet(mod.clave, cfg);
        try { if (typeof window.syncConfigUI === 'function') window.syncConfigUI(); else if (typeof window.renderSettings === 'function') window.renderSettings(); } catch (e) {}
        try { if (typeof window.aplicarLogoCliente === 'function') window.aplicarLogoCliente(); } catch (e) {}
      }
      bloquearCampos();
      return cambio;
    } catch (e) { console.warn('[Mi empresa] No se pudieron copiar los datos de la empresa a este módulo:', e && e.message); return false; }
    finally { aplicando = false; }
  }

  // En Ajustes, los datos de la empresa quedan de solo lectura y se explica dónde se cambian.
  function bloquearCampos() {
    ['set-razon-social', 'set-nombre-comercial', 'set-ruc'].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      el.readOnly = true; el.setAttribute('data-mpe-bloqueado', '1');
      el.title = 'Se cambia en «Mi empresa»';
      el.style.background = '#f1f5f9'; el.style.cursor = 'not-allowed';
    });
    var logo = document.getElementById('set-logo-input'); if (logo) { logo.disabled = true; logo.title = 'El logo se cambia en «Mi empresa»'; }
    var quitar = document.getElementById('btn-quitar-logo'); if (quitar) quitar.style.display = 'none';
    // Botones de "subir logo" que abren el selector de archivo
    var botones = document.querySelectorAll('[onclick*="set-logo-input"]');
    for (var i = 0; i < botones.length; i++) botones[i].style.display = 'none';
  }

  function tarjetaEnAjustes() {
    var mod = moduloDeEstaPagina(); if (!mod) return;
    var sec = document.getElementById('tab-' + mod.ajustes); if (!sec || document.getElementById('mpe-tarjeta')) return;
    var d = document.createElement('div');
    d.id = 'mpe-tarjeta';
    d.className = 'no-print';
    d.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:12px;justify-content:space-between;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:16px;padding:14px 16px;margin-bottom:16px;font-family:inherit';
    d.innerHTML = '<div style="flex:1;min-width:240px"><div style="font-weight:800;color:#065f46;font-size:15px">🏢 Mi empresa</div>' +
      '<div style="font-size:13px;color:#334155;margin-top:2px">La razón social, el nombre comercial, el RUC y el logo se cambian en un solo lugar y pasan solos a los 10 módulos. Ahí también ves qué le falta configurar a cada módulo.</div></div>' +
      '<button type="button" id="mpe-abrir-desde-ajustes" style="background:#047857;color:#fff;border:0;border-radius:10px;padding:9px 16px;font-weight:700;font-size:13px;cursor:pointer">Abrir Mi empresa</button>';
    sec.insertBefore(d, sec.firstChild);
    d.querySelector('button').addEventListener('click', abrir);
  }

  // ------------------------------------------------------------------ estado de cada módulo
  function revisar(mod, cfg) {
    // Devuelve { ok, linea, faltas[] } con lo esencial que cada módulo necesita.
    var f = [], l = [];
    if (!cfg && mod.n === '07') return { ok: true, linea: 'No necesita configuración: recibe solo los datos de los otros módulos.', faltas: [] };
    if (!cfg && (mod.n === '08' || mod.n === '10')) return { ok: true, opcional: true, linea: 'Opcional: configúralo solo si la empresa lo usa.', faltas: [] };
    if (!cfg) return { ok: false, linea: 'Todavía no se configura (no se ha abierto en esta empresa).', faltas: ['Abrir el módulo y revisar su Ajustes'] };
    var per = cfg.periodoActivo ? 'Periodo activo ' + cfg.periodoActivo : '';
    switch (mod.n) {
      case '01':
        if (!(Number(cfg.igvRate) > 0)) f.push('Tasa de IGV');
        if (!Array.isArray(cfg.tiposVenta) || !cfg.tiposVenta.length) f.push('Tipos de venta');
        l.push('IGV ' + (Number(cfg.igvRate) > 0 ? (Number(cfg.igvRate) <= 1 ? Math.round(cfg.igvRate * 100) : cfg.igvRate) + '%' : '—'));
        break;
      case '03':
        if (cfg.limiteBancarizacionSoles == null) f.push('Límite de bancarización');
        else l.push('Bancarización desde S/ ' + cfg.limiteBancarizacionSoles);
        break;
      case '04':
        if (!cfg.regimenTributario) f.push('Régimen tributario');
        else l.push(REGIMEN[cfg.regimenTributario] || cfg.regimenTributario);
        if (cfg.regimenTributario && cfg.regimenTributario !== 'nrus' && !(Number(cfg.tasaRentaMensual) > 0)) f.push('Tasa del pago a cuenta de Renta');
        else if (Number(cfg.tasaRentaMensual) > 0) l.push('Pago a cuenta ' + cfg.tasaRentaMensual + '%');
        break;
      case '05':
        if (!(Number(cfg.rmv) > 0)) f.push('Remuneración mínima (RMV)');
        else l.push('RMV S/ ' + cfg.rmv);
        if (!cfg.regimenLaboralDefault) f.push('Régimen laboral por defecto');
        if (!(Number(cfg.onpTasa) > 0)) f.push('Tasa ONP');
        break;
      case '08':
        if (!String(cfg.auditorResponsable || '').trim()) f.push('Auditor o consultor responsable');
        else l.push('Responsable: ' + cfg.auditorResponsable);
        break;
      case '09':
        if (!cfg.metodoValorizacion) f.push('Método de valorización');
        else l.push('Método ' + String(cfg.metodoValorizacion).toUpperCase());
        break;
      case '10':
        if (!cfg.baseReparto) f.push('Base de reparto de gastos indirectos');
        if (cfg.modoCIF === 'tasa' && !(Number(cfg.tasaCIF) > 0)) f.push('Tasa predeterminada de gastos indirectos');
        if (cfg.baseReparto) l.push('Reparto por ' + cfg.baseReparto);
        break;
    }
    if (['01', '02', '03', '04', '05', '06', '09', '10'].indexOf(mod.n) !== -1 && !cfg.razonSocial && !cfg.ruc) l.push('Datos de la empresa: se completan solos al abrir el módulo');
    if (per) l.unshift(per);
    return { ok: f.length === 0, linea: l.join(' · ') || 'Configurado', faltas: f };
  }

  async function leerConfigs() {
    var id = empresaId(), sb = cliente(); if (!id || !sb) return null;
    var r = await sb.from('app_config').select('app, clave, valor').eq('empresa_id', id).in('clave', MODULOS.map(function (m) { return m.clave; }));
    if (r.error) throw r.error;
    var porClave = {}; (r.data || []).forEach(function (f) { porClave[f.clave] = f.valor && typeof f.valor === 'object' ? f.valor : null; });
    var accesos = {};
    await Promise.all(MODULOS.map(async function (m) { accesos[m.n] = await tieneAcceso(id, m.app); }));
    return { porClave: porClave, accesos: accesos };
  }

  // ------------------------------------------------------------------ pantalla
  function estilos() {
    if (document.getElementById('mpe-css')) return;
    var st = document.createElement('style'); st.id = 'mpe-css';
    st.textContent = [
      '#mpe-fondo{position:fixed;inset:0;z-index:99995;background:rgba(15,23,42,.55);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px;font-family:Manrope,system-ui,-apple-system,"Segoe UI",sans-serif}',
      '#mpe-caja{background:#fff;border-radius:20px;max-width:880px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.35);color:#0f172a}',
      '#mpe-caja h2{margin:0;font-size:20px;font-weight:800}',
      '#mpe-caja h3{margin:0 0 10px;font-size:15px;font-weight:800;color:#065f46}',
      '.mpe-cab{display:flex;justify-content:space-between;align-items:center;padding:18px 22px;border-bottom:1px solid #e2e8f0;background:#ecfdf5;border-radius:20px 20px 0 0}',
      '.mpe-cuerpo{padding:18px 22px;display:grid;gap:18px}',
      '.mpe-bloque{border:1px solid #e2e8f0;border-radius:16px;padding:16px}',
      '.mpe-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '@media(max-width:640px){.mpe-grid{grid-template-columns:1fr}}',
      '.mpe-campo label{display:block;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:4px}',
      '.mpe-campo input{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:9px 11px;font-size:14px;font-family:inherit}',
      '.mpe-campo input[readonly]{background:#f1f5f9;color:#475569}',
      '.mpe-btn{background:#047857;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit}',
      '.mpe-btn.sec{background:#fff;color:#047857;border:1px solid #047857}',
      '.mpe-btn:disabled{opacity:.6;cursor:wait}',
      '.mpe-x{background:transparent;border:0;font-size:26px;line-height:1;cursor:pointer;color:#334155}',
      '.mpe-logo{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
      '.mpe-logo img{max-height:64px;max-width:180px;border:1px solid #e2e8f0;border-radius:10px;padding:4px;background:#fff}',
      '.mpe-msg{font-size:13px;min-height:18px;font-weight:600}',
      '.mpe-mod{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #f1f5f9;flex-wrap:wrap}',
      '.mpe-mod:first-child{border-top:0}',
      '.mpe-est{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;flex:none}',
      '.mpe-ok{background:#d1fae5;color:#047857}.mpe-mal{background:#fef3c7;color:#b45309}.mpe-no{background:#f1f5f9;color:#94a3b8}',
      '.mpe-mod .t{flex:1;min-width:200px;font-size:13px;color:#334155}',
      '.mpe-mod .t b{color:#0f172a;font-size:14px}',
      '.mpe-mod a{font-size:13px;font-weight:700;color:#047857;text-decoration:none;white-space:nowrap}',
      '.mpe-aviso{font-size:13px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:10px;padding:9px 12px}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  var logoNuevo; // undefined = no tocar; '' = quitar; 'data:...' = nuevo
  async function abrir() {
    estilos();
    cerrar();
    logoNuevo = undefined;
    var f = document.createElement('div'); f.id = 'mpe-fondo';
    f.innerHTML = '<div id="mpe-caja" role="dialog" aria-modal="true" aria-labelledby="mpe-titulo">' +
      '<div class="mpe-cab"><h2 id="mpe-titulo">🏢 Mi empresa</h2><button type="button" class="mpe-x" id="mpe-cerrar" aria-label="Cerrar">×</button></div>' +
      '<div class="mpe-cuerpo"><div class="mpe-bloque" id="mpe-datos"><h3>Datos de la empresa</h3><p class="mpe-msg">Cargando…</p></div>' +
      '<div class="mpe-bloque" id="mpe-modulos"><h3>Configuración de cada módulo</h3><p class="mpe-msg">Revisando…</p></div></div></div>';
    document.body.appendChild(f);
    f.addEventListener('click', function (e) { if (e.target === f) cerrar(); });
    document.getElementById('mpe-cerrar').addEventListener('click', cerrar);
    document.addEventListener('keydown', teclaEsc, true);
    pintarDatos();
    pintarModulos();
  }
  function teclaEsc(e) { if (e.key === 'Escape' && document.getElementById('mpe-fondo')) { e.stopPropagation(); cerrar(); } }
  function cerrar() { var f = document.getElementById('mpe-fondo'); if (f) f.remove(); document.removeEventListener('keydown', teclaEsc, true); }

  async function pintarDatos() {
    var caja = document.getElementById('mpe-datos'); if (!caja) return;
    var of, owner = false;
    try { of = await leerOficial(); owner = await esOwner(empresaId()); }
    catch (e) { caja.innerHTML = '<h3>Datos de la empresa</h3><p class="mpe-aviso">No se pudieron leer los datos de la empresa. Revisa tu conexión a internet e inténtalo de nuevo.</p>'; return; }
    if (!of) { caja.innerHTML = '<h3>Datos de la empresa</h3><p class="mpe-aviso">Elige una empresa e inicia sesión para ver sus datos.</p>'; return; }
    var ro = owner ? '' : ' readonly';
    var logoActual = (of.logo && of.logo !== LOGO_QUITADO) ? of.logo : '';
    caja.innerHTML = '<h3>Datos de la empresa</h3>' +
      (owner ? '<p style="font-size:13px;color:#475569;margin:0 0 12px">Lo que guardes aquí pasa solo a los 10 módulos (encabezados, reportes, PDF y Excel).</p>'
        : '<p class="mpe-aviso" style="margin:0 0 12px">Solo el dueño de la empresa puede cambiar estos datos. Si algo está mal, avísale.</p>') +
      '<div class="mpe-grid">' +
      '<div class="mpe-campo" style="grid-column:1/-1"><label for="mpe-razon">Razón social</label><input id="mpe-razon" maxlength="150" value="' + esc(of.razonSocial) + '"' + ro + '></div>' +
      '<div class="mpe-campo"><label for="mpe-nombre">Nombre comercial</label><input id="mpe-nombre" maxlength="120" value="' + esc(of.nombreComercial) + '"' + ro + '></div>' +
      '<div class="mpe-campo"><label for="mpe-ruc">RUC</label><input id="mpe-ruc" inputmode="numeric" maxlength="11" value="' + esc(of.ruc) + '"' + ro + '></div>' +
      '</div>' +
      '<div class="mpe-campo" style="margin-top:12px"><label>Logo (aparece en encabezados, PDF y Excel)</label><div class="mpe-logo">' +
      '<img id="mpe-logo-img" alt="Logo de la empresa"' + (logoActual ? ' src="' + esc(logoActual) + '"' : ' style="display:none"') + '>' +
      '<span id="mpe-logo-sin" style="font-size:13px;color:#64748b' + (logoActual ? ';display:none' : '') + '">Sin logo</span>' +
      (owner ? '<label class="mpe-btn sec" style="padding:7px 12px;font-size:13px">Elegir imagen<input type="file" id="mpe-logo-file" accept="image/png,image/jpeg" style="display:none"></label>' +
        '<button type="button" class="mpe-btn sec" id="mpe-logo-quitar" style="padding:7px 12px;font-size:13px' + (logoActual ? '' : ';display:none') + '">Quitar logo</button>' : '') +
      '</div></div>' +
      (owner ? '<div style="display:flex;gap:10px;align-items:center;margin-top:14px;flex-wrap:wrap"><button type="button" class="mpe-btn" id="mpe-guardar">Guardar y pasar a todos los módulos</button><span class="mpe-msg" id="mpe-msg"></span></div>' : '');
    if (!owner) return;
    document.getElementById('mpe-ruc').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 11); });
    document.getElementById('mpe-logo-file').addEventListener('change', function () {
      var file = this.files && this.files[0]; if (!file) return;
      reducirImagen(file).then(function (url) {
        logoNuevo = url;
        var img = document.getElementById('mpe-logo-img'); img.src = url; img.style.display = '';
        document.getElementById('mpe-logo-sin').style.display = 'none';
        document.getElementById('mpe-logo-quitar').style.display = '';
      }).catch(function (e) { aviso(e.message || 'No se pudo leer la imagen.'); });
    });
    document.getElementById('mpe-logo-quitar').addEventListener('click', function () {
      logoNuevo = '';
      var img = document.getElementById('mpe-logo-img'); img.removeAttribute('src'); img.style.display = 'none';
      document.getElementById('mpe-logo-sin').style.display = ''; this.style.display = 'none';
    });
    document.getElementById('mpe-guardar').addEventListener('click', async function () {
      var b = this, msg = document.getElementById('mpe-msg');
      var d = { razonSocial: document.getElementById('mpe-razon').value.trim(), nombreComercial: document.getElementById('mpe-nombre').value.trim(), ruc: document.getElementById('mpe-ruc').value.trim(), logo: logoNuevo };
      if (!d.razonSocial) { msg.style.color = '#b91c1c'; msg.textContent = 'Escribe la razón social.'; return; }
      if (!/^\d{11}$/.test(d.ruc)) { msg.style.color = '#b91c1c'; msg.textContent = 'El RUC debe tener 11 dígitos.'; return; }
      // El dígito verificador solo se revisa si el RUC cambia (así no se traba a quien ya trabaja con su RUC).
      if (d.ruc !== of.ruc && !rucValido(d.ruc)) { msg.style.color = '#b91c1c'; msg.textContent = 'El RUC no es válido: revisa los dígitos (el último no corresponde).'; return; }
      if (d.ruc !== of.ruc) {
        var seguir = await confirmarCambioRuc(of.ruc, d.ruc);
        if (!seguir) return;
      }
      if (!d.nombreComercial) d.nombreComercial = d.razonSocial;
      b.disabled = true; msg.style.color = '#047857'; msg.textContent = 'Guardando…';
      try {
        await guardarOficial(d);
        of = { ruc: d.ruc, razonSocial: d.razonSocial, nombreComercial: d.nombreComercial, logo: d.logo === undefined ? of.logo : (d.logo || LOGO_QUITADO) };
        logoNuevo = undefined;
        await aplicarAlModulo();
        msg.textContent = '✔ Guardado. Los módulos abiertos se actualizan solos; los demás, al abrirlos.';
        try { var n = document.querySelector('[data-mps-extra] .mps-empresa-nombre, #mps-barra .mps-empresa-nombre'); if (n) n.textContent = d.nombreComercial; } catch (e) {}
      } catch (e) { msg.style.color = '#b91c1c'; msg.textContent = 'No se guardó: ' + ((e && e.message) || e); }
      finally { b.disabled = false; }
    });
  }

  function confirmarCambioRuc(antes, despues) {
    return new Promise(function (resolver) {
      var caja = document.getElementById('mpe-datos');
      var d = document.createElement('div'); d.className = 'mpe-aviso'; d.style.marginTop = '12px';
      d.innerHTML = '⚠ Vas a cambiar el RUC de <b>' + esc(antes) + '</b> a <b>' + esc(despues) + '</b>. Hazlo solo si el RUC estaba mal escrito: el RUC identifica a la empresa en los libros y en SUNAT.' +
        '<div style="margin-top:8px;display:flex;gap:8px"><button type="button" class="mpe-btn" data-r="1" style="padding:7px 12px;font-size:13px">Sí, cambiar el RUC</button><button type="button" class="mpe-btn sec" data-r="0" style="padding:7px 12px;font-size:13px">Cancelar</button></div>';
      caja.appendChild(d);
      d.addEventListener('click', function (e) { var r = e.target.getAttribute('data-r'); if (r === null) return; d.remove(); resolver(r === '1'); });
    });
  }

  function reducirImagen(file) {
    return new Promise(function (ok, mal) {
      if (!/^image\/(png|jpe?g)$/.test(file.type)) return mal(new Error('Usa una imagen PNG o JPG.'));
      if (file.size > 5 * 1024 * 1024) return mal(new Error('La imagen pesa más de 5 MB.'));
      var lector = new FileReader();
      lector.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 400, k = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var url = c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9);
          if (url.length > 390000) url = c.toDataURL('image/jpeg', 0.75);
          if (url.length > 390000) return mal(new Error('El logo es demasiado grande; usa una imagen más simple.'));
          ok(url);
        };
        img.onerror = function () { mal(new Error('No se pudo leer la imagen.')); };
        img.src = lector.result;
      };
      lector.onerror = function () { mal(new Error('No se pudo leer el archivo.')); };
      lector.readAsDataURL(file);
    });
  }

  async function pintarModulos() {
    var caja = document.getElementById('mpe-modulos'); if (!caja) return;
    var info;
    try { info = await leerConfigs(); } catch (e) { info = null; }
    if (!info) { caja.innerHTML = '<h3>Configuración de cada módulo</h3><p class="mpe-aviso">No se pudo revisar la configuración (¿hay internet?).</p>'; return; }
    var periodos = {}, pendientes = 0;
    var filas = MODULOS.map(function (m) {
      if (info.accesos[m.n] === false) return '<div class="mpe-mod"><span class="mpe-est mpe-no">–</span><span class="t"><b>' + m.n + ' ' + esc(m.nombre) + '</b><br>No tienes acceso a este módulo.</span></div>';
      var cfg = info.porClave[m.clave] || null;
      var r = revisar(m, cfg);
      if (cfg && cfg.periodoActivo) periodos[cfg.periodoActivo] = (periodos[cfg.periodoActivo] || []).concat(m.n);
      if (!r.ok) pendientes++;
      var href = encodeURI(m.archivo) + '?tab=' + m.ajustes;
      return '<div class="mpe-mod" data-mpe-mod="' + m.n + '"><span class="mpe-est ' + (r.opcional ? 'mpe-no">–' : r.ok ? 'mpe-ok">✓' : 'mpe-mal">!') + '</span>' +
        '<span class="t"><b>' + m.n + ' ' + esc(m.nombre) + '</b><br>' + esc(r.linea) +
        (r.faltas.length ? '<br><span style="color:#b45309;font-weight:700">Falta: ' + esc(r.faltas.join(', ')) + '</span>' : '') + '</span>' +
        '<a href="' + href + '">Ir a Ajustes →</a></div>';
    }).join('');
    var claves = Object.keys(periodos);
    var avisoPer = claves.length > 1 ? '<p class="mpe-aviso" style="margin:0 0 10px">Los módulos no están en el mismo periodo: ' + claves.sort().map(function (p) { return '<b>' + esc(p) + '</b> (' + periodos[p].join(', ') + ')'; }).join(' · ') + '. Revisa que estés registrando en el mes correcto.</p>' : '';
    caja.innerHTML = '<h3>Configuración de cada módulo</h3>' +
      '<p style="font-size:13px;color:#475569;margin:0 0 10px">' + (pendientes ? pendientes + ' módulo(s) tienen algo pendiente. ' : 'Todo lo esencial está configurado. ') + 'Los parámetros propios de cada módulo (tasas, AFP, costos) se cambian en su Ajustes.</p>' +
      avisoPer + '<div>' + filas + '</div>';
  }

  // ------------------------------------------------------------------ arranque
  function iniciarEnModulo() {
    var mod = moduloDeEstaPagina(); if (!mod) return;
    var n = 0;
    var reloj = setInterval(function () {
      n++;
      if (document.querySelector('.mps-overlay')) { if (n > 120) clearInterval(reloj); return; } // aún en el ingreso
      var cfg = configDelModulo();
      var listo = mod.n === '07' || mod.n === '08' || (cfg && (cfg.ruc || cfg.razonSocial || n > 16));
      if (!listo || !empresaId()) { if (n > 120) clearInterval(reloj); return; }
      clearInterval(reloj);
      tarjetaEnAjustes();
      aplicarAlModulo();
    }, 750);
    // Si en otra pestaña se guardó «Mi empresa», este módulo se actualiza solo.
    window.addEventListener('storage', function (e) { if (e.key === 'mps_mi_empresa_cambio') aplicarAlModulo(); });
  }

  function iniciarEnModulos() {
    var b = document.getElementById('mps-abrir-mi-empresa'); if (b) b.addEventListener('click', abrir);
  }

  window.MypecarMiEmpresa = { abrir: abrir, aplicar: aplicarAlModulo, revisar: revisar, rucValido: rucValido, LOGO_QUITADO: LOGO_QUITADO };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { iniciarEnModulo(); iniciarEnModulos(); });
  else { iniciarEnModulo(); iniciarEnModulos(); }
})();
