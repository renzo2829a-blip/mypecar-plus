/**
 * mypecar-login.js
 * ============================================================================
 * Pantalla compartida de "Inicia sesión / Elige tu empresa" para las 9 apps
 * de MYPECAR CONTABLE. Un solo archivo, incluido igual en cada app — así
 * ninguna app tiene que dibujar su propio formulario de acceso.
 *
 * REQUISITOS (deben estar cargados ANTES de este archivo):
 *   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>
 *   <script src="mypecar-sync.js"></script>
 *   <script src="mypecar-login.js"></script>
 *
 * CÓMO USARLO (dentro de tu función de inicialización, DESPUÉS de MypecarSync.init):
 *
 *   MypecarSync.init({ url: '...', anonKey: '...', app: 'inventario' });
 *   await MypecarLogin.asegurarAcceso({ tituloApp: 'Inventario' });
 *   await MypecarSync.pullAll();
 *   // ... el resto de tu inicializarApp() sigue exactamente igual ...
 *
 * QUÉ HACE asegurarAcceso():
 *   - Si el archivo NO está conectado a Supabase (no se configuró url/anonKey,
 *     o falta el <script> de supabase-js), no bloquea nada: muestra un aviso
 *     chiquito de "trabajando sin nube" y la app sigue funcionando 100% local,
 *     como siempre.
 *   - Si ya había una sesión guardada y una empresa elegida, no muestra nada
 *     y continúa de inmediato (excepto que revalida la sesión si hay internet).
 *   - Si falta iniciar sesión y/o elegir empresa, muestra una pantalla
 *     completa (no se puede usar la app por debajo) hasta que el usuario:
 *       1) inicia sesión (o crea una cuenta), y
 *       2) elige una empresa ya creada, o crea una nueva.
 *   - Agrega una etiqueta fija arriba a la derecha con el nombre de la
 *     empresa activa, para cerrar sesión o cambiar de empresa sin recargar
 *     todo el flujo desde cero.
 * ============================================================================
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------
  // Anti-parpadeo (2026-11-20): en las 9 apps, la pantalla de la aplicación
  // se pintaba unos instantes antes de que apareciera el login. Se oculta la
  // página desde que carga este archivo (va en el <head>) y se muestra de
  // nuevo cuando asegurarAcceso() termina o cuando aparece una pantalla de
  // login/bloqueo (que cubre todo). Seguro: pase lo que pase, a los 6 segundos
  // la página se muestra sola, para que nunca quede en blanco.
  // Solo se aplica en los módulos ("108 0X ... Mypecar Plus.html"), no en
  // la landing (index.html), modulos.html ni legal.html.
  // ---------------------------------------------------------------------
  // ---------------------------------------------------------------------
  // "¿Cuál es tu nombre?" (2026-11-20): cada módulo preguntaba el nombre del usuario al abrir, 9
  // veces. El nombre sirve para la bitácora (quién hizo cada cosa). Ahora se toma solo de la
  // cuenta con la que entraste (nombre de Google, o la parte inicial del correo), se guarda UNA
  // vez en este equipo para todos los módulos, y la ventana ya no aparece. Si no hubiera sesión
  // (modo sin nube), todo sigue como antes. El nombre se puede cambiar en Seguridad.
  // ---------------------------------------------------------------------
  const NOMBRE_USUARIO_KEY = 'mypecar_usuario_nombre';
  (function envolverPromptDeNombre() {
    try {
      const original = window.prompt;
      window.prompt = function (msg, def) {
        if (typeof msg === 'string' && /^¿Cuál es tu nombre\?/.test(msg)) {
          let n = null;
          try { n = JSON.parse(localStorage.getItem(NOMBRE_USUARIO_KEY) || 'null'); } catch (e) {}
          if (n && String(n).trim()) return String(n).trim();
        }
        return original.apply(window, arguments);
      };
    } catch (e) { /* si algo falla, la ventana sale como siempre */ }
  })();
  async function guardarNombreDeUsuario() {
    try {
      if (!global.MypecarSync || !global.MypecarSync.auth || !global.MypecarSync.auth.sesionActual) return;
      const ses = await global.MypecarSync.auth.sesionActual();
      const u = ses && ses.user;
      if (!u) return;
      const meta = u.user_metadata || {};
      let nombre = meta.full_name || meta.name || '';
      if (!nombre && u.email) {
        nombre = String(u.email).split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      }
      nombre = String(nombre || '').trim().slice(0, 60);
      if (nombre) localStorage.setItem(NOMBRE_USUARIO_KEY, JSON.stringify(nombre));
    } catch (e) { /* opcional */ }
  }


  // (2026-12-10) Encabezado igual en los 10 módulos: el selector de periodo de Personal y Activos Fijos va dentro de un
  // recuadro con su etiqueta (como en Ventas, Compras…), y en Producción se unifican los textos y el orden.
  function unificarEncabezado() {
    try {
      const sel = document.getElementById('periodo-selector');
      if (sel && !sel.closest('.mps-chip, .px-3')) {
        const chip = document.createElement('div');
        chip.className = 'mps-chip mps-periodo';
        chip.innerHTML = '<small>Periodo activo</small>';
        sel.parentNode.insertBefore(chip, sel);
        chip.appendChild(sel);
      }
      const sel10 = document.getElementById('selector-periodo');
      const caja10 = sel10 && sel10.closest('.px-3');
      if (caja10 && !caja10.dataset.mpsUnif) {
        caja10.dataset.mpsUnif = '1';
        const et = caja10.querySelector('p:first-child'); if (et) et.textContent = 'Periodo activo';
        const sync = document.getElementById('sync-status-cont');
        if (sync) {
          const etn = sync.querySelector('p:first-child'); if (etn) etn.textContent = 'Guardado en la nube';
          if (sync.parentNode === caja10.parentNode && sync.nextElementSibling === caja10) sync.parentNode.insertBefore(caja10, sync);
        }
      }

      // Personal, Activos Fijos, Reportes y Auditoría: las pestañas van en la misma franja oscura que en los demás módulos (solo escritorio)
      const navB = document.querySelector('header > div:first-child nav');
      if (navB && window.matchMedia('(min-width:641px)').matches && !navB.parentElement.classList.contains('mps-banda')) {
        const banda = document.createElement('div');
        banda.className = 'mps-banda no-print';
        if (navB.classList.contains('mpm-sintabs')) banda.classList.add('mpm-sintabs');
        const cab = navB.closest('header');
        navB.parentNode.removeChild(navB); banda.appendChild(navB); cab.appendChild(banda);
      }
    } catch (e) { /* solo presentación */ }
    menuPeriodoPropio();
  }

  // (2026-12-10) Selector de periodo con menú propio (igual al de «Sede contable») en lugar de la lista nativa de Windows.
  // Solo con mouse y pantalla ancha; en celular se usa el selector del teléfono. El <select> sigue siendo el que guarda el valor.
  function menuPeriodoPropio() {
    try {
      if (!window.matchMedia('(hover:hover) and (pointer:fine) and (min-width:641px)').matches) return;
      if (!document.getElementById('mps-menu-periodo-css')) {
        const st = document.createElement('style'); st.id = 'mps-menu-periodo-css';
        st.textContent = [
          '.mps-menu-periodo{position:fixed;z-index:99998;background:#fff;color:#1e293b;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.18);font-family:"Manrope","Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;overflow:auto;min-width:150px;max-width:min(260px,92vw);max-height:70vh;padding:3px 0}',
          '.mps-menu-periodo .mp-tit{padding:5px 12px 3px;font-size:11px;font-weight:500;color:#94a3b8}',
          '.mps-menu-periodo .mp-op{padding:5px 12px;cursor:pointer;font-size:13px;font-weight:400;line-height:1.3;white-space:nowrap}',
          '.mps-menu-periodo .mp-op:hover,.mps-menu-periodo .mp-op.mp-foco{background:#f1f5f9}',
          '.mps-menu-periodo .mp-op.mp-act{background:#f0fdfa;color:#0f766e;font-weight:500}'
        ].join('');
        document.head.appendChild(st);
      }
      document.querySelectorAll('header select').forEach(sel => {
        if (sel.dataset.mpsMenu) return;
        sel.dataset.mpsMenu = '1';
        sel.addEventListener('mousedown', ev => { ev.preventDefault(); ev.stopPropagation(); abrirMenuPeriodo(sel); });
        sel.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); abrirMenuPeriodo(sel); }
        });
      });
    } catch (e) { /* solo presentación */ }
  }
  function abrirMenuPeriodo(sel) {
    const previo = document.getElementById('mps-menu-periodo');
    if (previo) { previo.remove(); return; }
    if (sel.disabled || !sel.options.length) return;
    const caja = sel.closest('.mps-chip, .px-3') || sel, r = caja.getBoundingClientRect();
    const m = document.createElement('div');
    m.id = 'mps-menu-periodo'; m.className = 'mps-menu-periodo'; m.setAttribute('role', 'listbox');
    m.style.top = Math.round(r.bottom + 6) + 'px';
    m.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + 'px';
    m.style.minWidth = Math.max(150, Math.round(r.width)) + 'px';
    let html = '<div class="mp-tit">Cambiar de periodo</div>';
    const bonito = t => t.toLowerCase().replace(/(^|[-–]\s*)([a-záéíóúñ])/g, (x, a, b) => a + b.toUpperCase());
    for (let i = 0; i < sel.options.length; i++) {
      const o = sel.options[i];
      html += '<div class="mp-op' + (i === sel.selectedIndex ? ' mp-act' : '') + '" role="option" data-i="' + i + '">' + (i === sel.selectedIndex ? '✓ ' : '') + escapeHtml(bonito(o.textContent.trim())) + '</div>';
    }
    m.innerHTML = html;
    document.body.appendChild(m);
    const cerrar = () => { m.remove(); document.removeEventListener('mousedown', fuera, true); document.removeEventListener('keydown', tecla, true); window.removeEventListener('blur', cerrar); };
    const fuera = ev => { if (!m.contains(ev.target)) cerrar(); };
    const elegir = i => { cerrar(); if (i !== sel.selectedIndex) { sel.selectedIndex = i; sel.dispatchEvent(new Event('change', { bubbles: true })); } };
    const ops = Array.prototype.slice.call(m.querySelectorAll('.mp-op'));
    let foco = Math.max(0, sel.selectedIndex);
    const marcar = () => { ops.forEach((e, k) => e.classList.toggle('mp-foco', k === foco)); if (ops[foco]) ops[foco].scrollIntoView({ block: 'nearest' }); };
    const tecla = ev => {
      if (['Escape', 'ArrowDown', 'ArrowUp', 'Enter'].indexOf(ev.key) >= 0) ev.stopPropagation();
      if (ev.key === 'Escape') { ev.preventDefault(); cerrar(); sel.focus(); }
      else if (ev.key === 'ArrowDown') { ev.preventDefault(); foco = Math.min(ops.length - 1, foco + 1); marcar(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); foco = Math.max(0, foco - 1); marcar(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); elegir(foco); }
    };
    m.addEventListener('click', ev => { const e = ev.target.closest('.mp-op'); if (e) elegir(parseInt(e.getAttribute('data-i'), 10)); });
    setTimeout(() => { document.addEventListener('mousedown', fuera, true); }, 0);
    document.addEventListener('keydown', tecla, true); window.addEventListener('blur', cerrar);
    marcar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', unificarEncabezado); else unificarEncabezado();

  function liberarPagina() {
    try { document.documentElement.classList.remove('mps-esperando'); } catch (e) {}
  }
  (function ocultarHastaVerificar() {
    try {
      let ruta = location.pathname;
      try { ruta = decodeURIComponent(ruta); } catch (e) {}
      if (!/108\s*(0\d|10)/.test(ruta)) return;
      // Encabezado uniforme (2026-11-20): mismo tamaño de letra, logo, recuadros y pestañas en
      // los 9 módulos, y las pestañas se acomodan en filas (sin barra de desplazamiento
      // horizontal). Solo escritorio; en celular manda mypecar-mobile.js.
      const eu = document.createElement('style');
      eu.id = 'mps-encabezado-uniforme';
      eu.textContent = [
        '@media (min-width:641px){',
        'header{position:static !important}',
                'header h1{font-size:21px !important;line-height:1.15 !important;letter-spacing:0 !important}',
        'header h1 span{font-size:11px !important}',
        'header .px-3.py-1\\.5{padding:3px 10px !important}',
        'header .px-3.py-1\\.5 p:first-child{font-size:9px !important}',
        'header .px-3.py-1\\.5 p:last-child{font-size:12px !important}',
        'header > div:first-child{padding-top:16px !important;padding-bottom:14px !important}',
        'header .mps-derecha{display:flex !important;align-items:center !important;justify-content:flex-end !important;flex-wrap:wrap !important;gap:12px !important}',
        'header .px-3.py-1\\.5,header .mps-chip{box-sizing:border-box !important;height:46px !important;min-width:120px !important;padding:5px 14px !important;border-radius:10px !important;display:flex !important;flex-direction:column !important;justify-content:center !important;align-items:flex-end !important;flex:0 0 auto !important;position:relative !important;background:rgba(0,0,0,.28) !important;border:1px solid rgba(255,255,255,.32) !important;text-align:right !important}',
        'header .px-3.py-1\\.5 > p:first-child,header .mps-chip > small{font-size:9px !important;line-height:1.1 !important;margin:0 !important;font-weight:700 !important;text-transform:uppercase !important;letter-spacing:.3px !important;opacity:.85;display:block}',
        'header .px-3.py-1\\.5 > p:last-child,header .px-3.py-1\\.5 > select,header .mps-chip > b{font-size:12.5px !important;line-height:1.25 !important;margin:0 !important;font-weight:700 !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important;max-width:230px !important;display:block}',
        'header .px-3.py-1\\.5 > select{padding:0 !important;height:auto !important;border:0 !important;background:transparent !important;text-align:right !important;direction:rtl}',
        'header .px-3.py-1\\.5.mps-caja-sel,header .mps-chip.mps-caja-sel{padding-right:28px !important;cursor:pointer}',
        'header .mps-caja-sel::after{content:"▾";position:absolute;right:10px;top:50%;transform:translateY(-50%);opacity:.9;font-size:12px}',
        'header .mps-caja-sel:hover{background:rgba(255,255,255,.16) !important}',
        'header select#periodo-selector{box-sizing:border-box !important;height:46px !important;min-width:120px !important;padding:0 14px !important;border-radius:10px !important;background:rgba(0,0,0,.28) !important;border:1px solid rgba(255,255,255,.32) !important;color:#fff !important;font-size:12.5px !important;font-weight:700 !important}',
        'header h1 ~ p{font-size:12px !important;line-height:1.3 !important;margin-top:2px !important}',
        '#header-empresa-linea,#header-empresa-badge{display:none !important}',
        'header p:has(#nav-empresa-name-sub){display:none !important}',
        'header #badge-ventas,header #badge-compras,header #badge-diario{display:none !important}',
        'header h1 ~ img{display:none !important}',
        'header img:not(#header-logo-cliente)[src^="data:"],header #header-logo-mypecar-fijo{display:none !important}',
        'header #header-logo-circulo{width:46px !important;height:46px !important;padding:5px !important;border:2px solid #facc15 !important;background:#fff !important;border-radius:9999px !important;box-shadow:0 2px 6px rgba(0,0,0,.25) !important;display:flex !important;align-items:center !important;justify-content:center !important;position:relative !important;flex:none !important;overflow:hidden !important}',
        'header #header-logo-circulo svg#header-logo-generico{width:100% !important;height:100% !important}',
        'header h1 ~ p img{height:20px !important;width:auto !important;margin-right:6px !important}',
        'header nav, header .mpm-tabs{display:flex !important;flex-wrap:wrap !important;overflow:visible !important;gap:4px !important;margin-top:10px !important;padding-top:6px !important;padding-bottom:8px !important}',
        'header nav > *, header .mpm-tabs > *{flex:0 0 auto !important;white-space:nowrap !important;font-size:13px !important;padding:7px 11px !important;line-height:1.3 !important;border-radius:8px !important;margin-left:0 !important}',
        'main{padding-top:14px !important;padding-bottom:18px !important}',
        'main .space-y-6>*{margin-top:0 !important;margin-bottom:0 !important}',
        'main .space-y-6>*+*{margin-top:14px !important}',
        'main .space-y-8>*{margin-top:0 !important;margin-bottom:0 !important}',
        'main .space-y-8>*+*{margin-top:16px !important}',
        'main .p-6{padding:14px 16px !important}',
        'main .p-5{padding:12px 14px !important}',
        'main .py-6{padding-top:14px !important;padding-bottom:14px !important}',
        'main .gap-6{gap:14px !important}',
        'main .mb-6{margin-bottom:14px !important}',
        'main .mt-6{margin-top:14px !important}',
        'main .rounded-2xl{border-radius:14px !important}',
        'main .text-2xl{font-size:20px !important;line-height:1.25 !important}',
        'main .text-xl{font-size:17px !important;line-height:1.3 !important}',
        'main .text-lg{font-size:15px !important;line-height:1.35 !important}',
        'main .p-2\\.5{padding:7px 10px !important}',
        'main .py-2\\.5{padding-top:8px !important;padding-bottom:8px !important}',
        'main .px-6{padding-left:16px !important;padding-right:16px !important}',
        'main table th,main table td{padding-top:6px !important;padding-bottom:6px !important}',
        'main .h-56{height:160px !important}',
        'main .h-64{height:190px !important}',
        'main .h-72{height:210px !important}',
        'main .h-80{height:260px !important}',
        'main .h-96{height:300px !important}',
        /* (2026-12-10) Recuadros del encabezado IGUALES en los 10 módulos: mismo fondo, borde y letras; selector de periodo legible */
        'header .px-3.py-1\\.5,header .mps-chip{background:rgba(2,44,34,.5) !important;border:1px solid rgba(110,231,183,.55) !important}',
        'header .px-3.py-1\\.5 > p:first-child,header .mps-chip > small{color:#a7f3d0 !important}',
        'header .px-3.py-1\\.5 > p:last-child,header .px-3.py-1\\.5 > select,header .mps-chip > b,header .mps-chip > select{color:#fff !important;font-family:inherit !important}',
        'header .mps-chip > select,header .mps-chip > select#periodo-selector,header .mps-chip > select#selector-periodo,header .mps-chip > select#header-periodo-select{box-sizing:border-box !important;min-width:0 !important;max-width:230px !important;height:auto !important;padding:0 !important;margin:0 !important;border:0 !important;border-radius:0 !important;background:transparent !important;font-size:12.5px !important;line-height:1.25 !important;font-weight:700 !important;text-align:right;direction:rtl;cursor:pointer;outline:none}',
        'header .px-3.py-1\\.5 > select{cursor:pointer;outline:none}',
        'header > div:first-child{max-width:80rem !important;margin-left:auto !important;margin-right:auto !important;padding-left:32px !important;padding-right:32px !important;box-sizing:border-box !important}',
        'header h1 ~ p{display:none !important}',
        '.mps-banda{background:rgba(2,44,34,.3);border-top:1px solid rgba(16,185,129,.3)}',
        '.mps-banda .tab-btn.bg-white{background:#ecfdf5 !important;color:#047857 !important;border:1px solid #d1fae5 !important}',
        '.mps-banda > nav{max-width:80rem !important;margin:0 auto !important;padding:8px 32px !important;box-sizing:border-box !important}',
        'header select option,header select optgroup{background:#fff !important;color:#0f172a !important;font-family:system-ui,-apple-system,"Segoe UI",sans-serif !important;font-weight:600 !important;direction:ltr !important}',
        '}'
      ].join('\n');
      (document.head || document.documentElement).appendChild(eu);
      const st = document.createElement('style');
      st.id = 'mps-anti-parpadeo';
      st.textContent = 'html.mps-esperando body{visibility:hidden!important}';
      (document.head || document.documentElement).appendChild(st);
      document.documentElement.classList.add('mps-esperando');
      setTimeout(liberarPagina, 6000);
    } catch (e) { liberarPagina(); }
  })();

  // ---------------------------------------------------------------------
  // Periodo activo = mes actual (2026-11-20). Antes cada módulo se abría en el último mes que se
  // había usado en él (uno en mayo, otro en junio...). Ahora, al abrir un módulo con periodos
  // (01 a 06), se pasa solo al mes de HOY: si ese mes ya existe se activa, y si no existe se crea
  // vacío con la misma función de cada módulo ("Nuevo periodo"). No borra ni cambia datos de
  // otros meses; el usuario puede volver a cualquier mes con el selector de periodo.
  // ---------------------------------------------------------------------
  // Logo uniforme (2026-11-20): los módulos 05 a 09 tenían un icono distinto en el círculo;
  // ahora todos muestran el mismo logo de MYPECAR (el pollito). Si el cliente sube su logo, ese manda.
  (function logoUniforme() {
    const SVG = '<svg id="header-logo-generico" viewBox="0 0 100 100" style="width:100%;height:100%"> <path d="M 50,15 C 35,15 25,28 30,42 C 32,46 36,49 40,51" stroke="#E11D48" stroke-width="4" fill="none" stroke-linecap="round"/> <circle cx="50" cy="20" r="4" fill="#FBBF24" /> <circle cx="43" cy="23" r="3" fill="#FBBF24" /> <polygon points="25,45 15,48 24,53" fill="#F59E0B" stroke="#D97706" stroke-width="1" /> <path d="M 30,42 C 30,55 45,65 60,60 C 75,55 78,38 70,28 C 62,18 52,22 45,28" fill="#FBBF24" /> <path d="M 50,10 C 53,5 57,5 60,10 C 63,15 57,20 50,22" fill="#EF4444" /> <circle cx="40" cy="38" r="3.5" fill="#1E293B" /> <circle cx="39" cy="36" r="1" fill="#FFFFFF" /> <path d="M 68,55 C 75,58 85,55 82,68 C 80,75 70,72 65,68" stroke="#F97316" stroke-width="2" fill="none" stroke-linecap="round" /> </svg>';
    function aplicar() {
      try {
        const g = document.querySelector('header i#header-logo-generico');
        if (!g) return;
        const tmp = document.createElement('div');
        tmp.innerHTML = SVG;
        const nuevo = tmp.firstChild;
        if (g.classList.contains('hidden')) nuevo.classList.add('hidden');
        g.replaceWith(nuevo);
      } catch (e) {}
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplicar); else aplicar();
  })();

  (function irAlMesActual() {
    try {
      let ruta = location.pathname;
      try { ruta = decodeURIComponent(ruta); } catch (e) {}
      const m = /108\s*0([1-6])/.exec(ruta);
      if (!m) return;
      const modulo = parseInt(m[1], 10);
      let hecho = false, intentos = 0;
      function hoyKey() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
      async function intentar() {
        if (hecho) return;
        intentos++;
        if (intentos > 40) { clearInterval(reloj); return; }           // se rinde a los ~20 s
        if (document.querySelector('.mps-overlay')) return;           // todavía hay pantalla de login
        if (typeof config === 'undefined' || !config || typeof switchPeriod !== 'function') return;
        const key = hoyKey();
        // Módulos 01 a 05: periodsData con los meses guardados. 06 (Activos Fijos) no lo usa.
        const tiene = (typeof periodsData !== 'undefined') && periodsData;
        if (modulo !== 6 && (!tiene || Object.keys(periodsData).length === 0)) return; // aún cargando los datos
        if (config.periodoActivo === key) { hecho = true; clearInterval(reloj); return; }
        hecho = true; clearInterval(reloj);
        if (modulo === 6) { await switchPeriod(key); const sel = document.getElementById('periodo-selector'); if (sel) sel.value = key; return; }
        if (periodsData[key]) { await switchPeriod(key); return; }
        if (modulo <= 4 && typeof createPeriod === 'function') {
          const mes = document.getElementById('new-periodo-mes-sel');
          const anio = document.getElementById('new-periodo-anio-sel');
          if (mes && anio) {
            mes.value = key.slice(5);
            if (!Array.from(anio.options).some(o => o.value === key.slice(0, 4))) {
              const o = document.createElement('option'); o.value = key.slice(0, 4); o.textContent = key.slice(0, 4); anio.appendChild(o);
            }
            anio.value = key.slice(0, 4);
            await createPeriod();
          }
          return;
        }
        if (modulo === 5 && typeof claveDePeriodo === 'function') {   // Personal
          periodsData[key] = { planilla: [], planillaRxH: [] };
          try { localStorage.setItem(claveDePeriodo(key), JSON.stringify(periodsData[key])); } catch (e) {}
          await switchPeriod(key);
        }
      }
      const reloj = setInterval(() => { intentar().catch(e => { console.warn('Periodo actual:', e); }); }, 500);
    } catch (e) { /* nunca debe impedir abrir el módulo */ }
  })();

  // ---------------------------------------------------------------------
  // Pestañas agrupadas en menús desplegables (2026-11-20). Reportes (29 pestañas) y Libro
  // Diario (21) llenaban el encabezado con 3-4 filas de botones. Aquí se AGRUPAN en menús
  // (Libros, Estados financieros, Gestión, ...). Son los MISMOS botones, con los mismos ids y
  // la misma acción (switchTab): solo se mueven de lugar. Solo escritorio.
  // ---------------------------------------------------------------------
  (function agruparPestanas() {
    try {
      let ruta = location.pathname;
      try { ruta = decodeURIComponent(ruta); } catch (e) {}
      let plan = null;
      if (/108\s*07/.test(ruta)) {
        plan = ['importar',
          ['Libros', ['diario', 'mayor', 'ventas', 'compras', 'analisis', 'balancecomp']],
          ['Estados financieros', ['situacion', 'existencias', 'notaseeff', 'resultados', 'patrimonio', 'flujocaja', 'flujocajaproy']],
          ['Gestión', ['informe', 'puntoequilibrio', 'resumendia', 'dashventas', 'dashgastos', 'cxc', 'cxp', 'general']],
          ['Impuestos', ['impuestos', 'detracciones', 'djmensual', 'djanual']],
          'auditoria', 'seguridad', 'ajustes'];
      } else if (/108\s*05/.test(ruta)) {
        plan = ['dashboard',
          ['Personal', ['ficha', 'contratos', 'locadores']],
          ['Pagos', ['planilla', 'rxh', 'renta5ta', 'boletas']],
          ['Beneficios', ['vacaciones', 'cts', 'gratificacion', 'liquidacion']],
          'seguridad', 'alertas', 'settings'];
      } else if (/108\s*04/.test(ruta)) {
        // H-01 (2026-12-09): los reportes y estados financieros viven solo en 07; el 04 queda para
        // registrar y cerrar el mes. «Reportes y EEFF» lleva a cada reporte del 07.
        plan = ['dashboard', 'shortcuts', 'diario', 'gastosreparados', 'reportes', 'puntoequilibrio',
          ['Más', ['consultas', 'nicniif', 'almacen']],
          'seguridad', 'alertas', 'settings'];
      }
      const st = document.createElement('style');
      st.id = 'mps-grupos-css';
      st.textContent = [
        '.mps-grupo{position:relative;display:inline-block;flex:none}',
        '.mps-grupo-btn{display:inline-flex;align-items:center;gap:6px;color:#fff;font-weight:600;cursor:pointer;border:0;background:transparent;font-family:inherit;white-space:nowrap}',
        '.mps-grupo-btn:hover,.mps-grupo.abierto .mps-grupo-btn,.mps-grupo.activo .mps-grupo-btn{background:rgba(255,255,255,.22) !important}',
        '.mps-grupo-btn::after{content:"▾";font-size:11px;opacity:.85}',
        '.mps-grupo-menu{display:none;position:absolute;top:calc(100% + 4px);left:0;z-index:99990;min-width:210px;padding:6px;border-radius:12px;background:rgba(15,23,42,.97);box-shadow:0 14px 34px rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.14)}',
        '.mps-grupo.abierto .mps-grupo-menu{display:block}',
        '.mps-grupo-menu > button{display:flex !important;width:100% !important;text-align:left !important;justify-content:flex-start !important;font-size:13px !important;padding:7px 10px !important;border-radius:8px !important;white-space:nowrap !important;margin:0 !important}',
        'header nav > .mps-grupo,header .mpm-tabs > .mps-grupo{padding:0 !important}',
        'header .mps-grupo-btn{font-size:13px !important;padding:7px 11px !important;line-height:1.3 !important;border-radius:8px !important}'
      ].join('\n');
      (document.head || document.documentElement).appendChild(st);
      if (!plan) return; // los módulos sin plan usan igual el menú «Más» de las pestañas en una línea

      function armar() {
        if (window.matchMedia && !window.matchMedia('(min-width:641px)').matches) return; // celular: sin cambios
        const primero = document.getElementById('btn-tab-' + (typeof plan[0] === 'string' ? plan[0] : plan[1][1][0]));
        const nav = primero && primero.parentElement;
        if (!nav || nav.getAttribute('data-mps-agrupado')) return;
        nav.setAttribute('data-mps-agrupado', '1');
        const nuevos = [];
        const grupos = [];
        plan.forEach(item => {
          if (typeof item === 'string') {
            const b = document.getElementById('btn-tab-' + item);
            if (b) nuevos.push(b);
            return;
          }
          const botones = item[1].map(id => document.getElementById('btn-tab-' + id)).filter(Boolean);
          if (!botones.length) return;
          const g = document.createElement('div');
          g.className = 'mps-grupo';
          const t = document.createElement('button');
          t.type = 'button';
          t.className = 'mps-grupo-btn';
          t.textContent = item[0];
          const m = document.createElement('div');
          m.className = 'mps-grupo-menu';
          botones.forEach(b => m.appendChild(b));
          g.appendChild(t); g.appendChild(m);
          t.addEventListener('click', ev => {
            ev.stopPropagation();
            const abre = !g.classList.contains('abierto');
            grupos.forEach(x => x.classList.remove('abierto'));
            if (abre) {
              g.classList.add('abierto');
              m.style.left = '0'; m.style.right = 'auto';
              const r = m.getBoundingClientRect();
              if (r.right > window.innerWidth - 8) { m.style.left = 'auto'; m.style.right = '0'; }
            }
          });
          m.addEventListener('click', () => g.classList.remove('abierto'));
          // Resalta el grupo cuando una de sus pestañas es la activa.
          const marcar = () => g.classList.toggle('activo', botones.some(b => b.classList.contains('bg-white') || !b.classList.contains('text-white')));
          new MutationObserver(marcar).observe(m, { attributes: true, subtree: true, attributeFilter: ['class'] });
          marcar();
          grupos.push(g);
          nuevos.push(g);
        });
        // Reordena: primero lo planificado y, después, lo que el módulo tuviera de más.
        const resto = Array.from(nav.children).filter(c => nuevos.indexOf(c) === -1);
        nuevos.forEach(n => nav.appendChild(n));
        resto.forEach(r => nav.appendChild(r));
        document.addEventListener('click', () => grupos.forEach(x => x.classList.remove('abierto')));
        document.addEventListener('keydown', ev => { if (ev.key === 'Escape') grupos.forEach(x => x.classList.remove('abierto')); });
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', armar); else armar();
    } catch (e) { /* el agrupado nunca debe impedir abrir el módulo */ }
  })();

  // ---------------------------------------------------------------------
  // Pestañas en UNA sola línea (2026-12-10, escritorio). Si no caben, las últimas pasan al menú «Más ▾» (penúltimo) y
  // «← Módulos» queda siempre al final. Son los MISMOS botones (mismos ids y acción): solo cambian de lugar al achicar la ventana.
  // ---------------------------------------------------------------------
  (function unaLineaDePestanas() {
    try {
      let ruta = location.pathname;
      try { ruta = decodeURIComponent(ruta); } catch (e) {}
      if (!/108\s*(0\d|10)/.test(ruta)) return;
      const ANCHO = '(min-width:641px)';
      const st = document.createElement('style');
      st.id = 'mps-una-linea-css';
      st.textContent = [
        '@media (min-width:641px){',
        'header nav,header .mpm-tabs{flex-wrap:nowrap !important;overflow:visible !important}',
        'header nav > *,header .mpm-tabs > *{flex:0 0 auto !important}',
        '.mps-mas-tit{padding:7px 10px 2px;font-size:11px;font-weight:700;color:#94a3b8;letter-spacing:.4px;text-transform:uppercase}',
        '.mps-mas-tit:first-child{padding-top:3px}',
        '}'
      ].join('\n');
      (document.head || document.documentElement).appendChild(st);

      let nav = null, masEl = null, orden = [], movidos = [], ocupado = false, firma = '';
      const esActiva = b => b.classList.contains('bg-white') || b.classList.contains('bg-emerald-50') || !b.classList.contains('text-white');
      const buscarNav = () => {
        const b = Array.prototype.find.call(document.querySelectorAll('[id^="btn-tab-"]'), x => !x.closest('.mps-grupo-menu'));
        return b ? b.parentElement : null;
      };
      const nombreGrupo = g => { const b = g.querySelector(':scope > .mps-grupo-btn'); return b ? b.textContent.trim() : ''; };

      function crearMas() {
        const g = document.createElement('div');
        g.className = 'mps-grupo mps-mas';
        g.style.display = 'none';
        const t = document.createElement('button');
        t.type = 'button'; t.className = 'mps-grupo-btn'; t.textContent = 'Más';
        const m = document.createElement('div'); m.className = 'mps-grupo-menu';
        g.appendChild(t); g.appendChild(m);
        t.addEventListener('click', ev => {
          ev.stopPropagation();
          const abre = !g.classList.contains('abierto');
          document.querySelectorAll('.mps-grupo.abierto').forEach(x => x.classList.remove('abierto'));
          if (abre) { g.classList.add('abierto'); m.style.left = 'auto'; m.style.right = '0'; }
        });
        m.addEventListener('click', () => g.classList.remove('abierto'));
        const marcar = () => g.classList.toggle('activo', Array.prototype.some.call(m.querySelectorAll('button'), esActiva));
        new MutationObserver(marcar).observe(m, { attributes: true, subtree: true, attributeFilter: ['class'] });
        return g;
      }

      function restaurar() {
        if (!nav) return;
        // vuelve cada botón a su sitio original, en el orden original
        movidos.forEach(x => { if (x.padre) x.padre.appendChild(x.el); else nav.appendChild(x.el); });
        movidos = [];
        if (masEl) { const menu = masEl.querySelector(':scope > .mps-grupo-menu'); if (menu) menu.querySelectorAll('.mps-mas-tit').forEach(e => e.remove()); }
        orden.forEach(u => { if (u.style) u.style.display = u.dataset && u.dataset.mpsOcultoPorMas ? '' : u.style.display; if (u.dataset) delete u.dataset.mpsOcultoPorMas; });
      }

      function ajustar() {
        if (ocupado) return;
        if (!window.matchMedia(ANCHO).matches) { ocupado = true; try { restaurar(); if (masEl && masEl.classList.contains('mps-mas')) masEl.style.display = 'none'; } finally { ocupado = false; } return; }
        const n = buscarNav(); if (!n) return;
        ocupado = true;
        try {
          if (n !== nav) { nav = n; orden = []; movidos = []; masEl = null; }
          restaurar();
          const volver = document.getElementById('mps-volver');
          // «Más» existente (Libro Diario) o creado aquí
          masEl = Array.prototype.find.call(nav.querySelectorAll(':scope > .mps-grupo'), g => nombreGrupo(g) === 'Más') || nav.querySelector(':scope > .mps-mas');
          const masFijo = !!(masEl && !masEl.classList.contains('mps-mas'));
          if (!masEl) masEl = crearMas();
          const menuMas = masEl.querySelector(':scope > .mps-grupo-menu');
          // unidades = todo lo que hay en la barra salvo «Más» y «← Módulos»
          const hijos = Array.prototype.slice.call(nav.children).filter(c => c !== masEl && c !== volver);
          hijos.forEach(h => { if (orden.indexOf(h) < 0) orden.push(h); });
          orden = orden.filter(h => h.parentElement === nav || h === masEl);
          const unidades = orden.filter(h => h !== masEl && h !== volver);
          // «Más» y «← Módulos» siempre al final, en ese orden
          unidades.forEach(u => nav.appendChild(u));
          nav.appendChild(masEl); if (volver) nav.appendChild(volver);
          const cs = getComputedStyle(nav);
          const hueco = parseFloat(cs.columnGap) || parseFloat(cs.gap) || 4;
          const disponible = nav.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
          const ancho = el => { const d = el.style.display; el.style.display = ''; const w = el.getBoundingClientRect().width; el.style.display = d; return w; };
          masEl.style.display = '';
          const wMas = ancho(masEl), wVolver = volver ? ancho(volver) : 0;
          const ws = unidades.map(ancho);
          const suma = ws.reduce((a, b) => a + b, 0) + hueco * Math.max(0, ws.length - 1);
          const reservaVolver = volver ? wVolver + hueco : 0;
          let cuantas = unidades.length;
          if (masFijo) {
            if (suma + reservaVolver + wMas + hueco > disponible) cuantas = 0; // se recalcula abajo
          } else if (suma + reservaVolver <= disponible) {
            masEl.style.display = 'none'; return;
          }
          const libre = disponible - reservaVolver - wMas - hueco;
          let acum = 0; cuantas = 0;
          for (let i = 0; i < unidades.length; i++) {
            const w = ws[i] + (i ? hueco : 0);
            if (acum + w > libre) break;
            acum += w; cuantas = i + 1;
          }
          if (masFijo && suma + reservaVolver + wMas + hueco <= disponible) cuantas = unidades.length;
          if (cuantas >= unidades.length) { if (!masFijo) masEl.style.display = 'none'; return; }
          // las que no caben pasan al menú «Más» (los grupos se abren en la lista con su título)
          unidades.slice(cuantas).forEach(u => {
            if (u.classList.contains('mps-grupo')) {
              const tit = document.createElement('div'); tit.className = 'mps-mas-tit'; tit.textContent = nombreGrupo(u);
              menuMas.appendChild(tit);
              Array.prototype.slice.call(u.querySelectorAll(':scope > .mps-grupo-menu > button')).forEach(b => { movidos.push({ el: b, padre: u.querySelector(':scope > .mps-grupo-menu') }); menuMas.appendChild(b); });
              u.dataset.mpsOcultoPorMas = '1'; u.style.display = 'none';
            } else {
              movidos.push({ el: u, padre: null });
              menuMas.appendChild(u);
            }
          });
          masEl.style.display = '';
          masEl.classList.toggle('activo', Array.prototype.some.call(menuMas.querySelectorAll('button'), esActiva));
        } finally { ocupado = false; firma = firmaActual(); }
      }
      const firmaActual = () => { const n = buscarNav(); const b = document.getElementById('tab-alertas-badge'); return (n ? n.clientWidth : 0) + '|' + (b ? b.textContent : '') + '|' + (document.getElementById('mps-volver') ? 1 : 0) + '|' + document.querySelectorAll('[id^="btn-tab-"]').length + '|' + document.querySelectorAll('.mps-grupo').length; };
      let temporizador = null;
      const programar = () => { clearTimeout(temporizador); temporizador = setTimeout(ajustar, 120); };
      window.addEventListener('resize', programar);
      window.addEventListener('load', () => { [200, 900, 2500, 6000].forEach(ms => setTimeout(ajustar, ms)); });
      document.addEventListener('DOMContentLoaded', () => { setTimeout(ajustar, 400); });
      setInterval(() => { if (document.visibilityState === 'visible' && !ocupado && firmaActual() !== firma) ajustar(); }, 1500);
      window.mpsAjustarPestanas = ajustar;
    } catch (e) { /* las pestañas en una línea nunca deben impedir abrir el módulo */ }
  })();

  // Avisos propios (2026-12-03, H-08 primera tanda): reemplazan los alert() del navegador.
  // Se ven igual en todos los equipos, no congelan la página, quedan en pantalla hasta pulsar
  // «Entendido» (o Esc) y se leen bien en celular. Si llegan varios, se muestran uno tras otro.
  // Las confirmaciones (confirm/prompt) NO se tocan en esta tanda.
  (function avisosPropios() {
    if (global.mpsAlerta) return;
    const cola = [];
    let abierto = false;
    function estilos() {
      if (document.getElementById('mps-aviso-css')) return;
      const st = document.createElement('style');
      st.id = 'mps-aviso-css';
      st.textContent = [
        '.mps-av-fondo{position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}',
        '.mps-av{background:#fff;color:#0f172a;max-width:520px;width:100%;max-height:86vh;display:flex;flex-direction:column;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:Manrope,Inter,"Segoe UI",system-ui,sans-serif;border-top:6px solid #0f766e}',
        '.mps-av.adv{border-top-color:#d97706}.mps-av.err{border-top-color:#dc2626}.mps-av.ok{border-top-color:#16a34a}',
        '.mps-av h2{font-size:16px;font-weight:800;margin:0;padding:16px 20px 6px;line-height:1.3}',
        '.mps-av .mps-av-txt{padding:4px 20px 6px;font-size:14px;line-height:1.5;white-space:pre-line;overflow:auto;color:#334155}',
        '.mps-av .mps-av-pie{padding:12px 20px 16px;display:flex;justify-content:flex-end}',
        '.mps-av button{background:#0f766e;color:#fff;border:0;border-radius:10px;padding:10px 22px;font:700 14px inherit;cursor:pointer;min-height:42px}',
        '.mps-av.adv button{background:#b45309}.mps-av.err button{background:#b91c1c}.mps-av.ok button{background:#15803d}',
        '.mps-av button:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}',
        '@media (max-width:640px){.mps-av-fondo{align-items:flex-end;padding:0}.mps-av{border-radius:18px 18px 0 0;max-height:90vh}.mps-av .mps-av-pie button{width:100%}}'
      ].join('\n');
      (document.head || document.documentElement).appendChild(st);
    }
    function tipoDe(t) {
      if (/^\s*⛔/.test(t) || /^\s*no se pudo/i.test(t)) return 'err';
      if (/^\s*⚠/.test(t) || /aviso importante|atención/i.test(t)) return 'adv';
      if (/✔/.test(t)) return 'ok';
      return '';
    }
    function partir(texto) {
      const t = String(texto == null ? '' : texto).replace(/\r\n/g, '\n');
      const i = t.indexOf('\n\n');
      const primera = i > 0 ? t.slice(0, i).trim() : '';
      if (primera && primera.length <= 80 && primera.indexOf('\n') === -1) return { titulo: primera.replace(/^[⚠️⛔✔\s]+/u, '') || 'Aviso', cuerpo: t.slice(i + 2).trim() };
      return { titulo: 'Aviso', cuerpo: t.trim() };
    }
    function siguiente() {
      if (abierto || !cola.length) return;
      if (!document.body) { document.addEventListener('DOMContentLoaded', siguiente, { once: true }); return; }
      abierto = true;
      const { texto, resolver } = cola.shift();
      estilos();
      const previo = document.activeElement;
      const { titulo, cuerpo } = partir(texto);
      const fondo = document.createElement('div');
      fondo.className = 'mps-av-fondo';
      const caja = document.createElement('div');
      caja.className = 'mps-av ' + tipoDe(String(texto));
      caja.setAttribute('role', 'alertdialog');
      caja.setAttribute('aria-modal', 'true');
      const h = document.createElement('h2'); h.id = 'mps-av-tit-' + Date.now(); h.textContent = titulo;
      const p = document.createElement('div'); p.className = 'mps-av-txt'; p.textContent = cuerpo;
      const pie = document.createElement('div'); pie.className = 'mps-av-pie';
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Entendido';
      caja.setAttribute('aria-labelledby', h.id);
      pie.appendChild(b); caja.appendChild(h); if (cuerpo) caja.appendChild(p); caja.appendChild(pie); fondo.appendChild(caja);
      document.body.appendChild(fondo);
      function cerrar() {
        document.removeEventListener('keydown', tecla, true);
        fondo.remove(); abierto = false;
        try { if (previo && previo.focus) previo.focus(); } catch (e) {}
        resolver();
        siguiente();
      }
      function tecla(ev) { if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); cerrar(); } else if (ev.key === 'Tab') { ev.preventDefault(); b.focus(); } }
      b.addEventListener('click', cerrar);
      document.addEventListener('keydown', tecla, true);
      setTimeout(() => b.focus(), 0);
    }
    // mpsAlerta(texto) → muestra el aviso y devuelve una promesa que se cumple al cerrarlo.
    global.mpsAlerta = function (texto) {
      return new Promise((resolver) => { cola.push({ texto, resolver }); siguiente(); });
    };
  })();

  // Vistas por perfil (2026-12-03): Dueño, Asistente o Contador deciden qué pestañas se ven primero.
  // Vive en mypecar-vistas.js; si ese archivo no carga, el módulo se ve completo como siempre.
  (function cargarVistas() {
    try {
      let ruta = location.pathname; try { ruta = decodeURIComponent(ruta); } catch (e) {}
      if (!/108\s*\d\d/.test(ruta) || window.MypecarVistas || document.querySelector('script[src*="mypecar-vistas.js"]')) return;
      const sc = document.createElement('script');
      sc.src = 'mypecar-vistas.js';
      (document.head || document.documentElement).appendChild(sc);
    } catch (e) { /* opcional */ }
  })();

  // «Mi empresa» (H-10, 2026-12-09): datos de la empresa en un solo lugar y estado de configuración
  // de los 10 módulos. Vive en mypecar-miempresa.js; si no carga, cada módulo funciona como antes.
  (function cargarMiEmpresa() {
    try {
      let ruta = location.pathname; try { ruta = decodeURIComponent(ruta); } catch (e) {}
      if (!/108\s*\d\d/.test(ruta) || window.MypecarMiEmpresa || document.querySelector('script[src*="mypecar-miempresa.js"]')) return;
      const sc = document.createElement('script');
      sc.src = 'mypecar-miempresa.js';
      (document.head || document.documentElement).appendChild(sc);
    } catch (e) { /* opcional */ }
  })();

  const EMPRESA_NOMBRE_KEY = 'mypecar_empresa_activa_nombre';
  let estilosInyectados = false;
  let overlayEl = null;

  // ARREGLO (2026-09-24, 2do hallazgo del mismo día -- causa raíz de que el
  // globito siga mostrando una empresa vieja aunque el encabezado ya esté
  // bien): EMPRESA_NOMBRE_KEY era una SOLA clave global, compartida por
  // todas las empresas -- justo lo que el resto del sistema ya dejó de
  // hacer con los datos reales (ver el aislamiento por empresa en
  // mypecar-sync.js, sufijo "::emp_<id>"). El nombre del globito solo se
  // refresca con un dato en vivo de Supabase (obtenerDatos); si esa llamada
  // falla justo en ese instante (sin internet, Supabase lento), el código
  // ya conservaba "el último nombre conocido" -- pero como la clave era
  // global, ese "último nombre conocido" podía ser el de una empresa
  // TOTALMENTE DISTINTA (p.ej. seguía en pantalla "DEMO DOS" porque fue la
  // última que se pudo confirmar por red, aunque la empresa realmente
  // activa ahora fuera "PIOS CHICKEN SANTA CLARA", ya correcta en el
  // encabezado porque esos datos sí están aislados localmente por empresa
  // y no dependen de la red). Se corrige guardando y leyendo el nombre
  // cacheado también con el sufijo "::emp_<id>" -- así, si la red falla, el
  // peor caso es no tener aún un nombre cacheado PARA ESA empresa (se
  // muestra el genérico "Empresa activa" hasta que la red vuelva), pero
  // nunca se muestra el nombre de una empresa distinta.
  function claveNombreEmpresa(empresaId) {
    return empresaId ? (EMPRESA_NOMBRE_KEY + '::emp_' + empresaId) : EMPRESA_NOMBRE_KEY;
  }

  function lsGet(key, fallback) {
    try { const v = localStorage.getItem(key); return v !== null ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  // ---------------------------------------------------------------------
  // Estilos (inyectados una sola vez, sin depender de ningún CSS externo)
  // ---------------------------------------------------------------------
  function injectStyles() {
    if (estilosInyectados) return;
    estilosInyectados = true;
    const css = `
      @font-face{font-family:'Manrope';font-style:normal;font-weight:200 800;font-display:swap;src:url('fonts/manrope-latin-wght-normal.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
      .mps-overlay { position:fixed; inset:0; z-index:99999; overflow-y:auto;
        background:linear-gradient(135deg,#04231f 0%,#0b5d52 55%,#0f8f7f 100%);
        display:flex; align-items:center; justify-content:center; padding:14px 16px; box-sizing:border-box;
        font-family: 'Manrope','Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif; }
      .mps-overlay input, .mps-overlay button, .mps-overlay select, .mps-overlay textarea, .mps-aviso-lic { font-family:inherit; }
      .mps-card { background:#fff; border-radius:20px; width:100%; max-width:390px; margin:auto;
        box-shadow:0 30px 80px rgba(2,8,23,.45); padding:22px 24px 20px; box-sizing:border-box; }
      .mps-marca { display:flex; align-items:center; gap:12px; margin-bottom:14px; }
      .mps-logo { flex:none; width:42px; height:42px; border-radius:12px; background:#fff;
        box-shadow:0 4px 14px rgba(15,23,42,.14), inset 0 0 0 1px #e2e8f0; display:grid; place-items:center; }
      .mps-logo svg { width:23px; height:23px; }
      .mps-marca-n { font-size:17px; font-weight:800; color:#0f172a; line-height:1.1; letter-spacing:.2px; }
      .mps-marca-s { font-size:12px; color:#64748b; margin-top:2px; }
      .mps-titulo { font-size:21px; font-weight:800; color:#0f172a; margin:0 0 4px; line-height:1.15; }
      .mps-subtitulo { font-size:13px; color:#64748b; margin:0 0 14px; line-height:1.4; }
      .mps-tabs { display:flex; gap:6px; margin-bottom:14px; background:#f1f5f9; border-radius:12px; padding:4px; }
      .mps-tab { flex:1; text-align:center; padding:9px 6px; border-radius:9px; font-size:13px;
        font-weight:700; color:#64748b; cursor:pointer; user-select:none; }
      .mps-tab.activa { background:#fff; color:#0f172a; box-shadow:0 1px 4px rgba(15,23,42,.14); }
      .mps-label { font-size:12.5px; font-weight:700; color:#1e293b; margin:10px 0 4px; display:block; }
      .mps-input { width:100%; box-sizing:border-box; padding:10px 14px; border:1px solid #dbe3ee; background:#f8fafc;
        border-radius:12px; font-size:14px; min-height:44px; margin-bottom:2px; color:#0f172a; }
      .mps-input::placeholder { color:#94a3b8; }
      .mps-input:focus { outline:none; border-color:#0f766e; background:#fff; box-shadow:0 0 0 4px rgba(15,118,110,.14); }
      .mps-btn { width:100%; padding:11px 14px; min-height:44px; border:none; border-radius:12px; font-size:14px;
        font-weight:800; cursor:pointer; margin-top:12px; transition:filter .15s, transform .1s; }
      .mps-btn:active { transform:scale(.99); }
      .mps-btn-primario { background:#0f766e; color:#fff; box-shadow:0 8px 20px rgba(15,118,110,.28); }
      .mps-btn-primario:hover { filter:brightness(1.07); }
      .mps-btn-primario:disabled { opacity:.6; cursor:default; box-shadow:none; }
      .mps-btn-secundario { background:#fff; color:#0f172a; border:1px solid #dbe3ee; }
      .mps-link { color:#0f766e; font-size:12.5px; font-weight:600; cursor:pointer; text-decoration:underline; }
      .mps-error { background:#fef2f2; color:#b91c1c; font-size:12.5px; border-radius:10px;
        padding:9px 11px; margin-top:10px; line-height:1.4; }
      .mps-ok { background:#f0fdf4; color:#15803d; font-size:12.5px; border-radius:10px;
        padding:9px 11px; margin-top:10px; line-height:1.4; }
      .mps-empresa-item { display:flex; align-items:center; justify-content:space-between; gap:12px;
        border:1px solid #dbe3ee; border-radius:13px; padding:11px 14px; margin-bottom:8px; background:#fff;
        cursor:pointer; transition:.15s; }
      .mps-empresa-item:hover { border-color:#0f766e; background:#f0fdfa; box-shadow:0 6px 16px rgba(15,118,110,.10); }
      .mps-empresa-nombre { font-weight:800; font-size:14px; color:#0f172a; }
      .mps-empresa-ruc { font-size:12px; color:#64748b; margin-top:2px; }
      .mps-ir { flex:none; color:#0f766e; font-weight:800; font-size:12.5px; white-space:nowrap; }
      .mps-btn-google { background:#fff; color:#0f172a; border:1px solid #dbe3ee; display:flex; align-items:center;
        justify-content:center; gap:10px; margin-top:0; }
      .mps-btn-google:hover { background:#f8fafc; }
      .mps-btn-google:disabled { opacity:.6; cursor:default; }
      .mps-separador { display:flex; align-items:center; gap:12px; color:#94a3b8; font-size:12px; margin:12px 0 2px; }
      .mps-separador::before, .mps-separador::after { content:""; flex:1; height:1px; background:#e2e8f0; }
      .mps-terminos { display:flex; align-items:flex-start; gap:9px; margin-top:12px; font-size:12.5px; color:#334155; line-height:1.4; cursor:pointer; }
      .mps-terminos input { flex:none; width:18px; height:18px; margin-top:1px; accent-color:#0f766e; cursor:pointer; }
      .mps-terminos a { color:#0f766e; font-weight:700; }
      .mps-ayuda { font-size:12px; color:#64748b; margin:9px 0 0; line-height:1.4; }
      .mps-centro { text-align:center; margin:10px 0 0; }
      .mps-contacto { display:flex; flex-direction:column; align-items:center; gap:8px; margin-top:14px; }
      .mps-contacto-btn { display:block; width:100%; box-sizing:border-box; text-align:center; text-decoration:none;
        background:#16a34a; color:#fff; font-weight:800; font-size:14px; padding:11px 14px; border-radius:12px; }
      .mps-aviso-lic { position:fixed; top:10px; left:50%; transform:translateX(-50%); z-index:99997; width:calc(100vw - 24px); max-width:560px; box-sizing:border-box;
        display:flex; align-items:flex-start; gap:10px; border-radius:14px; padding:10px 12px 10px 14px; font-size:13.5px; line-height:1.4;
        box-shadow:0 8px 24px rgba(15,23,42,.18); font-family:'Manrope','Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif; }
      .mps-aviso-lic.amb { background:#fffbeb; border:1px solid #fcd34d; color:#92400e; }
      .mps-aviso-lic.roj { background:#fef2f2; border:1px solid #fca5a5; color:#991b1b; }
      .mps-aviso-lic.ver { background:#ecfdf5; border:1px solid #6ee7b7; color:#065f46; }
      .mps-aviso-lic .mps-acc { cursor:pointer; font-weight:800; text-decoration:underline; white-space:nowrap; }
      .mps-prueba { background:#ecfdf5; border:1px solid #6ee7b7; border-radius:14px; padding:14px; margin:14px 0 6px; text-align:center; }
      .mps-prueba p { margin:6px 0 10px; font-size:13.5px; line-height:1.45; color:#065f46; }
      .mps-aviso-lic a { color:inherit; font-weight:800; }
      .mps-aviso-lic .x { flex:none; cursor:pointer; font-weight:800; opacity:.7; padding:0 2px; }
      .mps-contador { font-size:12px; color:#64748b; margin:10px 0 8px; }
      @media (max-width:480px) {
        .mps-card { padding:20px 16px 18px; border-radius:18px; }
        .mps-titulo { font-size:20px; }
        .mps-input { font-size:16px; }
      }
      .mps-pie { text-align:center; margin-top:12px; font-size:12px; color:#94a3b8; line-height:1.4; }
      .mps-barra { display:flex; align-items:center; justify-content:space-between; gap:10px; flex:none; width:100%;
        box-sizing:border-box; background:#04231f; padding:5px 14px; min-height:36px;
        font-family:'Manrope','Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif; }
      .mps-volver { display:inline-flex; align-items:center; gap:6px; background:rgba(255,255,255,.12); color:#fff;
        border:1px solid rgba(255,255,255,.28); border-radius:999px; padding:5px 13px; font-size:12.5px; font-weight:700;
        text-decoration:none; white-space:nowrap; }
      .mps-volver:hover { background:rgba(255,255,255,.22); }
      .mps-badge { background:#fff; border:1px solid #e2e8f0; border-radius:999px; padding:5px 13px; font-size:12.5px;
        font-weight:700; color:#0f172a; cursor:pointer; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:62vw; }
      .mps-badge:hover { background:#f0fdfa; }
      @media print { .mps-barra { display:none !important; } }
      .mps-pestana { display:inline-flex; align-items:center; gap:6px; flex:none; white-space:nowrap; cursor:pointer;
        padding:6px 14px; border-radius:8px; font-size:14px; font-weight:600; line-height:1.4; color:#fff !important;
        background:rgba(255,255,255,.14); border:1px solid rgba(255,255,255,.32); text-decoration:none !important;
        font-family:inherit; margin-left:4px; }
      .mps-pestana:hover { background:rgba(255,255,255,.26); }
      @media print { .mps-pestana { display:none !important; } }
      .mps-pago { margin-top:12px; padding:11px 12px; border:1px solid #bbf7d0; background:#f0fdf4; border-radius:12px; }
      .mps-pago-tit { font-weight:800; font-size:14px; color:#166534; margin-bottom:6px; }
      .mps-pago-planes { display:flex; gap:14px; flex-wrap:wrap; font-size:13px; margin-bottom:6px; }
      .mps-pago-planes label { display:flex; align-items:center; gap:5px; cursor:pointer; }
      .mps-pago-paso { font-size:12.5px; color:#334155; margin:2px 0; }
      .mps-selector { cursor:pointer; }
      .mps-selector:not(.mps-caja-sel)::after { content:" ▾"; opacity:.85; }
      .mps-selector:hover { filter:brightness(1.15); }
      .mps-badge-menu { position:fixed; top:40px; right:12px; z-index:99998; background:#fff; color:#0f172a;
        border:1px solid #e2e8f0; border-radius:12px; box-shadow:0 12px 32px rgba(0,0,0,.22);
        font-family:'Manrope','Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif; overflow:auto; min-width:230px; max-width:min(340px,92vw); max-height:70vh; }
      .mps-menu-titulo { padding:9px 14px 4px; font-size:11px; font-weight:800; letter-spacing:.6px; text-transform:uppercase; color:#64748b; }
      .mps-menu-emp { padding:8px 14px; cursor:pointer; font-size:13.5px; font-weight:700; line-height:1.25; }
      .mps-menu-emp small { display:block; font-weight:500; font-size:11.5px; color:#64748b; }
      .mps-menu-emp.activa { background:#f0fdfa; color:#0f766e; }
      .mps-menu-emp:hover { background:#f1f5f9; }
      .mps-menu-sep { border:0; border-top:1px solid #e2e8f0; margin:4px 0; }
      .mps-menu-item, .mps-menu-carga { padding:9px 14px; font-size:13px; cursor:pointer; }
      .mps-menu-carga { color:#64748b; cursor:default; }
      .mps-menu-item:hover { background:#f1f5f9; }
      .mps-aviso-local { position:fixed; bottom:10px; left:10px; z-index:99998; background:#fffbeb;
        border:1px solid #fde68a; color:#92400e; border-radius:8px; padding:7px 11px; font-size:12px;
        font-family: 'Manrope','Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif; }
    `;
    const styleTag = document.createElement('style');
    styleTag.textContent = css;
    document.head.appendChild(styleTag);
  }

  function limpiarOverlay() {
    if (overlayEl && overlayEl.parentNode) overlayEl.parentNode.removeChild(overlayEl);
    overlayEl = null;
  }

  function mensajeError(err) {
    const m = (err && err.message) || String(err);
    if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
    if (/already registered|user already exists/i.test(m)) return 'Ya existe una cuenta con ese correo. Intenta iniciar sesión.';
    if (/password should be at least/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres.';
    if (/rate limit/i.test(m)) return 'Demasiados intentos seguidos. Espera un minuto e intenta de nuevo.';
    return 'Ocurrió un problema: ' + escapeHtml(m);
  }

  // ---------------------------------------------------------------------
  // Aviso "sin nube" (cuando MypecarSync no está conectado a Supabase)
  // ---------------------------------------------------------------------
  function mostrarAvisoSinNube() {
    injectStyles();
    if (document.getElementById('mps-aviso-local')) return;
    const div = document.createElement('div');
    div.id = 'mps-aviso-local';
    div.className = 'mps-aviso-local';
    div.textContent = '⚠️ Trabajando solo en este dispositivo (sin conexión a la nube configurada).';
    document.body.appendChild(div);
  }

  // ---------------------------------------------------------------------
  // Flujo principal
  // ---------------------------------------------------------------------
  function asegurarAcceso(opciones) {
    opciones = opciones || {};
    injectStyles();

    return new Promise(async (resolveOriginal) => {
      const resolve = async (v) => { await guardarNombreDeUsuario(); liberarPagina(); resolveOriginal(v); if (v && v.modo !== 'local') setTimeout(() => { try { avisarRespaldoPendiente(); } catch (e) {} }, 8000); };
      const estado = global.MypecarSync ? global.MypecarSync.getEstado() : { conectadoASupabase: false };

      if (!estado.conectadoASupabase) {
        mostrarAvisoSinNube();
        resolve({ modo: 'local' });
        return;
      }

      // ¿Ya había sesión y empresa activa? Si hay internet, validamos que la
      // sesión siga viva; si no hay internet, confiamos en lo guardado
      // (filosofía: la app debe poder abrirse sin conexión).
      if (estado.empresaActiva) {
        if (!navigator.onLine) {
          await resolverSiAutorizada(estado.empresaActiva, opciones, resolve);
          return;
        }
        try {
          const session = await global.MypecarSync.auth.sesionActual();
          if (session) {
            await resolverSiAutorizada(estado.empresaActiva, opciones, resolve);
            return;
          }
        } catch (e) { /* sigue al flujo de login */ }
      }

      mostrarFlujoCompleto(opciones, async () => {
        await resolverSiAutorizada(global.MypecarSync.empresas.activaId(), opciones, resolve);
      });
    });
  }

  // ---------------------------------------------------------------------
  // Control de licenciamiento (2026-09-12): antes de dejar pasar a la app,
  // se confirma en la nube que la empresa esté "autorizada" (ver
  // mypecar-sync.js → empresas.obtenerEstado — el estado real vive en
  // Supabase y solo Carlos puede cambiarlo desde el Table Editor). Si no
  // lo está, se muestra una pantalla de bloqueo en vez de resolver la
  // promesa — la app que llamó a asegurarAcceso() se queda esperando (su
  // "await MypecarLogin.asegurarAcceso(...)") sin poder continuar, así que
  // ninguna pantalla ni dato de la app llega a pintarse.
  // ---------------------------------------------------------------------
  async function resolverSiAutorizada(empresaId, opciones, resolve) {
    const estadoEmpresa = await global.MypecarSync.empresas.obtenerEstado(empresaId);
    if (estadoEmpresa !== 'autorizada') {
      mostrarBloqueoPorAprobacion(opciones, estadoEmpresa);
      return;
    }
    // Control de acceso por app (2026-09-16): además de que la EMPRESA esté
    // autorizada, el usuario puntual tiene que tener PERMISO para ESTA app en
    // particular — lo decide el Contador Jefe (dueño) desde "Gestionar
    // accesos". El dueño mismo siempre tiene acceso a todo (ver
    // usuario_tiene_acceso_app en la base de datos), así que este paso nunca
    // lo bloquea a él.
    const appActual = global.MypecarSync.appActual ? global.MypecarSync.appActual() : null;
    const tieneAcceso = await global.MypecarSync.empresas.tieneAccesoApp(empresaId, appActual);
    if (!tieneAcceso) {
      mostrarBloqueoPorPermisoApp(opciones, empresaId);
      return;
    }
    // ARREGLO (2026-09-24, causa raíz REAL de "el globito muestra una
    // empresa distinta a la del encabezado"): EMPRESA_NOMBRE_KEY solo se
    // actualizaba en el instante exacto de elegir una empresa del listado
    // (ver renderElegirEmpresa/renderFormCrearEmpresa más abajo) — pero esta
    // función, resolverSiAutorizada(), es el camino que se usa en TODAS las
    // demás cargas de página normales (ya había sesión y empresa activa, no
    // se pasó por el listado). En ese camino nunca se refrescaba el nombre
    // cacheado del globito, así que se quedaba pegado con el nombre de la
    // ÚLTIMA empresa elegida a mano alguna vez — aunque la empresa
    // REALMENTE activa (y los datos/encabezado de la propia app, ya
    // correctamente aislados por empresa) hubiera cambiado desde entonces,
    // por ejemplo al cambiar de empresa en OTRA pestaña/app, o con una
    // simple recarga (F5) después de eso. Por eso Carlos veía el encabezado
    // correcto (p.ej. "PIOS CHICKEN SANTA CLARA") pero el globito con el
    // nombre de otra empresa (p.ej. "DEMO DOS"). Se corrige refrescando el
    // nombre cacheado con el dato real de Supabase ANTES de pintar el
    // globito, cada vez que se confirma el acceso — si no hay conexión justo
    // en este instante, se conserva el último nombre conocido (igual que el
    // resto del archivo hace en estos casos) en vez de dejar la app sin
    // poder abrir.
    try {
      const datosEmpresaActiva = await global.MypecarSync.empresas.obtenerDatos(empresaId);
      if (datosEmpresaActiva) {
        lsSet(claveNombreEmpresa(empresaId), datosEmpresaActiva.nombreComercial || datosEmpresaActiva.razonSocial || 'Empresa');
      }
    } catch (e) { /* sin conexión justo ahora: se conserva el último nombre conocido -- PERO SOLO el de ESTA MISMA empresa (clave aislada), nunca el de otra */ }
    montarBadge(opciones);
    resolve({ modo: 'nube', empresaId });
  }

  function mostrarBloqueoPorPermisoApp(opciones, empresaId) {
    limpiarOverlay();
    overlayEl = document.createElement('div');
    overlayEl.className = 'mps-overlay';
    liberarPagina();
    document.body.appendChild(overlayEl);

    overlayEl.innerHTML = `
      <div class="mps-card">
        <p class="mps-titulo">🔒 No tienes acceso a esta aplicación</p>
        <p class="mps-subtitulo" style="margin-bottom:0;">Tu Contador Jefe (administrador de esta empresa) todavía no te dio permiso para usar "${escapeHtml(opciones.tituloApp || 'esta aplicación')}". Tus datos guardados en otras apps no se ven afectados — consulta con él para que te habilite el acceso desde "Gestionar accesos".</p>
        <p style="text-align:center;margin-top:18px;">
          <span class="mps-link" id="mps-link-otra-empresa-permiso">Elegir otra empresa</span>
          &nbsp;·&nbsp;
          <span class="mps-link" id="mps-link-cerrar-sesion-permiso">Cerrar sesión</span>
        </p>
      </div>
    `;
    overlayEl.querySelector('#mps-link-otra-empresa-permiso').addEventListener('click', () => {
      renderElegirEmpresa(opciones, () => window.location.reload());
    });
    overlayEl.querySelector('#mps-link-cerrar-sesion-permiso').addEventListener('click', async () => {
      try { await global.MypecarSync.auth.cerrarSesion(); } catch (e) {}
      window.location.reload();
    });
  }

  // ---------------------------------------------------------------------
  // Pago por Yape con activación automática (2026-11-20)
  // ---------------------------------------------------------------------
  function cajaPagoHtml() {
    const num = YAPE.numero.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
    return `
      <div class="mps-pago" id="mps-caja-pago">
        <div class="mps-pago-tit">Paga con Yape y entra al instante</div>
        <div class="mps-pago-planes">
          <label><input type="radio" name="mps-plan" value="mensual" checked /> Mensual <b>S/ ${YAPE.mensual}</b></label>
          <label><input type="radio" name="mps-plan" value="anual" /> Anual <b>S/ ${YAPE.anual}</b></label>
        </div>
        <p class="mps-pago-paso">1. Yapea al <b>${num}</b> el monto exacto.</p>
        <p class="mps-pago-paso">2. Escribe tu nombre como aparece en Yape y pulsa el botón: <b>entras de inmediato</b>.</p>
        <input class="mps-input" id="mps-pago-nombre" placeholder="Tu nombre en Yape (ej. Juan Pérez)" autocomplete="name" />
        <button class="mps-btn mps-btn-primario" id="mps-pago-btn" style="margin-top:8px;">Ya hice mi Yape</button>
        <div id="mps-pago-msg"></div>
      </div>`;
  }

  function activarCajaPago(estadoEmpresa, esPrueba) {
    const caja = overlayEl && overlayEl.querySelector('#mps-caja-pago');
    if (!caja) return;
    let sondeo = null;
    const msg = (t, tipo) => { caja.querySelector('#mps-pago-msg').innerHTML = t ? `<div class="${tipo === 'ok' ? 'mps-ok' : 'mps-error'}">${t}</div>` : ''; };
    function vigilar(empresaId) {
      if (sondeo) clearInterval(sondeo);
      sondeo = setInterval(async () => {
        if (!document.body.contains(caja)) { clearInterval(sondeo); return; }
        try {
          const est = await global.MypecarSync.empresas.obtenerEstado(empresaId);
          // En prueba la empresa YA está autorizada: solo se recarga cuando el pago convierte la prueba en suscripción.
          const lic = esPrueba ? global.MypecarSync.empresas.obtenerLicencia(empresaId) : null;
          if (est === 'autorizada' && !(esPrueba && lic && lic.plan_nombre === 'prueba')) { clearInterval(sondeo); window.location.reload(); }
        } catch (e) { /* se reintenta */ }
      }, 6000);
    }
    caja.querySelector('#mps-pago-btn').addEventListener('click', async () => {
      const nombre = caja.querySelector('#mps-pago-nombre').value.trim();
      const plan = (caja.querySelector('input[name="mps-plan"]:checked') || {}).value || 'mensual';
      if (nombre.length < 3) { msg('Escribe tu nombre como aparece en Yape.', 'er'); return; }
      const btn = caja.querySelector('#mps-pago-btn');
      btn.disabled = true; btn.textContent = 'Enviando…';
      const empresaId = global.MypecarSync.empresas.activaId();
      try {
        const r = await global.MypecarSync.empresas.reportarPago(empresaId, plan, nombre);
        global.MypecarSync.empresas.avisar(empresaId, 'pago_reportado');
        if (r && r.activada && r.provisional) {
          // Acceso provisional de 48 horas: entra ya; el pago se confirma solo cuando llegue el Yape.
          msg('Listo: tu empresa quedó activa por 48 horas mientras confirmamos tu Yape. Entrando…', 'ok');
          setTimeout(() => window.location.reload(), 1500);
          return;
        }
        if (r && r.activada) { window.location.reload(); return; }
        msg(esPrueba ? 'Listo. Apenas veamos tu Yape, tu suscripción queda activa sola y se suman los días de prueba que te quedan. No cierres esta pantalla.' : 'Listo. Apenas lleguemos a ver tu Yape, tu empresa se activa sola. No cierres esta pantalla.', 'ok');
        btn.textContent = 'Esperando tu pago…';
        vigilar(empresaId);
      } catch (e) {
        const t = String((e && e.message) || e);
        msg(/due[nñ]o/i.test(t) ? 'Solo el dueño de la empresa puede avisar el pago.' : 'No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.', 'er');
        btn.disabled = false; btn.textContent = 'Ya hice mi Yape';
      }
    });
  }

  // (2026-11-24) Pantalla "Suscribirme" durante la prueba: se puede cerrar y seguir probando. Los días que sobren de la prueba
  // se suman a la suscripción (la base de datos extiende desde el vencimiento actual). Incluye descargar un respaldo.
  function mostrarSuscripcion() {
    limpiarOverlay();
    overlayEl = document.createElement('div');
    overlayEl.className = 'mps-overlay';
    document.body.appendChild(overlayEl);
    overlayEl.innerHTML = `
      <div class="mps-card">
        ${marcaHtml('Cuentas claras para tu empresa')}
        <p class="mps-titulo">Suscríbete a MYPECAR PLUS</p>
        <p class="mps-subtitulo" style="margin-bottom:0;">Tu prueba gratuita sigue corriendo: los días que te falten se <b>suman</b> a tu suscripción y tus datos se conservan tal como están.</p>
        ${cajaPagoHtml()}
        ${contactoHtml('Hola, quiero suscribirme a MYPECAR PLUS.')}
        <p style="text-align:center;margin-top:18px;">
          <span class="mps-link" id="mps-link-respaldo-sus">Descargar un respaldo de mi empresa</span>
          &nbsp;·&nbsp;
          <span class="mps-link" id="mps-link-seguir-prueba">Seguir con mi prueba</span>
        </p>
      </div>
    `;
    activarCajaPago('autorizada', true);
    overlayEl.querySelector('#mps-link-seguir-prueba').addEventListener('click', () => limpiarOverlay());
    overlayEl.querySelector('#mps-link-respaldo-sus').addEventListener('click', () => descargarRespaldoEmpresa());
  }

  function mostrarBloqueoPorAprobacion(opciones, estadoEmpresa) {
    limpiarOverlay();
    overlayEl = document.createElement('div');
    overlayEl.className = 'mps-overlay';
    liberarPagina();
    document.body.appendChild(overlayEl);

    let titulo, mensaje, msgWa;
    let pruebaHtml = '';
    const empresaIdBloqueo = global.MypecarSync.empresas.activaId();
    let licBloqueo = null;
    try { licBloqueo = (JSON.parse(localStorage.getItem('mps_licencia_' + empresaIdBloqueo)) || null); } catch (e) {}
    const eraPrueba = !!(licBloqueo && licBloqueo.plan_nombre === 'prueba');
    if (eraPrueba && (estadoEmpresa === 'vencida' || estadoEmpresa === 'suspendida')) {
      titulo = '⏰ Terminó tu prueba gratuita de ' + DIAS_PRUEBA + ' días';
      mensaje = 'Gracias por probar MYPECAR PLUS. Tus datos siguen guardados: suscríbete con Yape aquí abajo y vuelves a entrar con todo como lo dejaste.';
      msgWa = 'Hola, terminó mi prueba gratuita de MYPECAR PLUS y quiero suscribirme.';
    } else if (estadoEmpresa === 'vencida') {
      titulo = '⏰ Licencia vencida';
      mensaje = 'La licencia de esta empresa venció y terminó el periodo de gracia. Tus datos siguen guardados: apenas se renueve, vuelve a abrir esta página y todo estará como lo dejaste.';
      msgWa = 'Hola, quiero renovar mi licencia de MYPECAR PLUS.';
    } else if (estadoEmpresa === 'suspendida') {
      titulo = '⛔ Licencia no vigente';
      mensaje = 'Tu licencia no está vigente. Escríbenos para renovarla: apenas se registre el pago, vuelves a entrar y todo estará como lo dejaste.';
      msgWa = 'Hola, mi empresa figura suspendida en MYPECAR PLUS y quiero renovar mi licencia.';
    } else {
      titulo = quierePrueba() ? '🎁 ¡Casi listo! Empieza tus ' + DIAS_PRUEBA + ' días gratis' : '⏳ Empresa pendiente de aprobación';
      pruebaHtml = `
        <div class="mps-prueba">
          <div class="mps-pago-tit">🎁 Prueba gratis ${DIAS_PRUEBA} días</div>
          <p>Usa los 9 módulos sin pagar y sin tarjeta. Verás cuántos días te quedan. Al terminar te invitamos a suscribirte; tus datos no se borran.</p>
          <button class="mps-btn mps-btn-primario" id="mps-prueba-btn">Empezar mi prueba gratis</button>
          <div id="mps-prueba-msg"></div>
        </div>`;
      mensaje = 'Tu empresa fue registrada correctamente. Para activarla, paga con Yape aquí abajo: al avisar tu pago, entras de inmediato con acceso por 48 horas mientras confirmamos. Si prefieres otra forma de pago, escríbenos.';
      msgWa = 'Hola, registré mi empresa en MYPECAR PLUS y quiero activarla.';
    }

    overlayEl.innerHTML = `
      <div class="mps-card">
        ${marcaHtml('Cuentas claras para tu empresa')}
        <p class="mps-titulo">${titulo}</p>
        <p class="mps-subtitulo" style="margin-bottom:0;">${mensaje}</p>
        ${pruebaHtml}
        ${cajaPagoHtml()}
        ${contactoHtml(msgWa)}
        <p style="text-align:center;margin-top:18px;">
          <span class="mps-link" id="mps-link-otra-empresa">Elegir otra empresa</span>
          &nbsp;·&nbsp;
          <span class="mps-link" id="mps-link-cerrar-sesion-bloqueo">Cerrar sesión</span>
        </p>
      </div>
    `;
    activarCajaPago(estadoEmpresa);
    const btnPrueba = overlayEl.querySelector('#mps-prueba-btn');
    if (btnPrueba) {
      btnPrueba.addEventListener('click', async () => {
        const msgP = overlayEl.querySelector('#mps-prueba-msg');
        const decirP = (t, ok) => { msgP.innerHTML = t ? `<div class="${ok ? 'mps-ok' : 'mps-error'}">${t}</div>` : ''; };
        btnPrueba.disabled = true; btnPrueba.textContent = 'Activando…';
        try {
          const r = await global.MypecarSync.empresas.iniciarPruebaGratis(global.MypecarSync.empresas.activaId());
          if (r && r.ok) {
            decirP('¡Listo! Tienes ' + (r.dias || DIAS_PRUEBA) + ' días gratis. Entrando…', true);
            try { sessionStorage.removeItem('mps_quiere_prueba'); } catch (e) {}
            global.MypecarSync.empresas.avisar(global.MypecarSync.empresas.activaId(), 'prueba_iniciada'); // aviso al administrador (una sola vez por empresa)
            setTimeout(() => window.location.reload(), 1200);
            return;
          }
          if (r && r.motivo === 'empresa_ya_activa') { window.location.reload(); return; }
          decirP(textoMotivoPrueba(r && r.motivo), false);
        } catch (e) {
          decirP(/due[nñ]o/i.test(String((e && e.message) || e)) ? 'Solo el dueño de la empresa puede iniciar la prueba.' : 'No se pudo conectar. Revisa tu internet e inténtalo de nuevo.', false);
        }
        btnPrueba.disabled = false; btnPrueba.textContent = 'Empezar mi prueba gratis';
      });
    }
    overlayEl.querySelector('#mps-link-otra-empresa').addEventListener('click', () => {
      renderElegirEmpresa(opciones, () => window.location.reload());
    });
    overlayEl.querySelector('#mps-link-cerrar-sesion-bloqueo').addEventListener('click', async () => {
      try { await global.MypecarSync.auth.cerrarSesion(); } catch (e) {}
      window.location.reload();
    });
  }

  function mostrarFlujoCompleto(opciones, alTerminar) {
    limpiarOverlay();
    overlayEl = document.createElement('div');
    overlayEl.className = 'mps-overlay';
    liberarPagina();
    document.body.appendChild(overlayEl);

    (async () => {
      let session = null;
      try { session = await global.MypecarSync.auth.sesionActual(); } catch (e) {}
      if (session) {
        renderElegirEmpresa(opciones, alTerminar);
      } else {
        renderLogin(opciones, alTerminar);
      }
    })();
  }

  // Cabecera de marca de las pantallas de ingreso (solo presentación)
  function marcaHtml(subtitulo) {
    return '<div class="mps-marca"><div class="mps-logo" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="#0f766e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/></svg></div>' +
      '<div><div class="mps-marca-n">MYPECAR PLUS</div><div class="mps-marca-s">' + subtitulo + '</div></div></div>';
  }

  // ---------------------------------------------------------------------
  // Paso 1: Iniciar sesión / Crear cuenta
  // ---------------------------------------------------------------------
  // Datos para que el cliente te escriba cuando su empresa está pendiente, por vencer o vencida.
  // COMPLÉTALOS: whatsapp = número con código de país y sin signos (ej. '51999999999');
  // correo = el que quieras mostrar. Si los dejas vacíos, los avisos dicen "tu proveedor".
  const CONTACTO = { whatsapp: '51996378921', correo: '' };
  // Yape del negocio (pago automático): el cliente yapea a este número y la empresa se activa sola.
  const YAPE = { numero: '996378921', mensual: 59, anual: 590 };

  // (2026-11-24) Prueba gratuita de 14 días: el botón de la página de inicio entra con ?prueba=1. Se recuerda durante la
  // sesión para destacar la prueba cuando la empresa nueva todavía esté pendiente. No da acceso por sí sola: lo decide Supabase.
  const DIAS_PRUEBA = 14;
  function quierePrueba() {
    try {
      if (new URLSearchParams(location.search).get('prueba') === '1') sessionStorage.setItem('mps_quiere_prueba', '1');
      return sessionStorage.getItem('mps_quiere_prueba') === '1';
    } catch (e) { return false; }
  }
  quierePrueba(); // recuerda ?prueba=1 apenas carga, aunque la pantalla de pendiente aparezca después de iniciar sesión
  function textoMotivoPrueba(motivo) {
    switch (motivo) {
      case 'ruc_invalido': return 'El RUC de esta empresa no es válido (revisa los 11 dígitos). Crea la empresa con tu RUC real para usar la prueba.';
      case 'prueba_ya_usada': return 'Esta empresa, este RUC o este usuario ya usó su prueba gratuita. Para seguir, suscríbete con Yape aquí abajo.';
      case 'ruc_de_otra_empresa': return 'Ese RUC ya pertenece a otra empresa activa. Escríbenos por WhatsApp para ayudarte.';
      case 'tope_diario': return 'Hoy se agotaron las pruebas gratuitas. Vuelve mañana o suscríbete con Yape aquí abajo.';
      default: return 'No se pudo iniciar la prueba. Inténtalo de nuevo o escríbenos por WhatsApp.';
    }
  }

  function contactoHtml(mensajeWa) {
    const partes = [];
    const wa = String(CONTACTO.whatsapp || '').replace(/\D/g, '');
    if (wa) partes.push('<a class="mps-contacto-btn" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent(mensajeWa || 'Hola, necesito ayuda con MYPECAR PLUS.') + '">Escribir por WhatsApp</a>');
    if (CONTACTO.correo) partes.push('<a class="mps-link" href="mailto:' + escapeHtml(CONTACTO.correo) + '">' + escapeHtml(CONTACTO.correo) + '</a>');
    return partes.length ? '<div class="mps-contacto">' + partes.join('') + '</div>' : '';
  }

  // Versión vigente de los Términos y la Política de privacidad (legal.html).
  // Si se cambia el texto legal, subir esta fecha: se volverá a registrar la aceptación.
  const VERSION_TERMINOS = '2026-11-13';
  const TERMINOS_KEY = 'mypecar_terminos_ok';

  const SVG_GOOGLE = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';

  function renderLogin(opciones, alTerminar, pestañaInicial) {
    overlayEl.innerHTML = `
      <div class="mps-card">
        ${marcaHtml('Cuentas claras para tu empresa')}
        <p class="mps-titulo">${opciones.tituloApp ? escapeHtml(opciones.tituloApp) : 'Inicia sesión'}</p>
        <p class="mps-subtitulo">Entra para consultar las cuentas de tus empresas.</p>
        <div id="mps-zona-form"></div>
        <div id="mps-zona-msg"></div>
        <p class="mps-pie">Tus datos siguen guardándose en este dispositivo aunque no tengas internet.</p>
      </div>
    `;

    function filaTerminos() {
      let ya = false;
      try { ya = localStorage.getItem(TERMINOS_KEY) === VERSION_TERMINOS; } catch (e) {}
      return `
        <label class="mps-terminos">
          <input type="checkbox" id="mps-acepto" ${ya ? 'checked' : ''} />
          <span>Acepto los <a href="legal.html#terminos" target="_blank" rel="noopener">Términos</a> y la
          <a href="legal.html#privacidad" target="_blank" rel="noopener">Política de privacidad</a>.</span>
        </label>`;
    }
    function aceptoMarcado() {
      const ok = overlayEl.querySelector('#mps-acepto').checked;
      if (!ok) { mostrarMsg('Obligatorio: marca la casilla de Términos y Política de privacidad para ingresar.', 'error'); return false; }
      try { localStorage.setItem(TERMINOS_KEY, VERSION_TERMINOS); } catch (e) {}
      return true;
    }

    function renderPrincipal() {
      const zona = overlayEl.querySelector('#mps-zona-form');
      zona.innerHTML = `
        <button class="mps-btn mps-btn-google" id="mps-btn-google" type="button">${SVG_GOOGLE}<span>Continuar con Google</span></button>
        <div class="mps-separador"><span>o con tu correo</span></div>
        <label class="mps-label" for="mps-email">Correo electrónico</label>
        <input class="mps-input" type="email" id="mps-email" autocomplete="username" inputmode="email" placeholder="tu@empresa.com" />
        <button class="mps-btn mps-btn-primario" id="mps-btn-enlace" type="button">Ingresar con correo</button>
        ${filaTerminos()}
        <p class="mps-ayuda">Te enviaremos un enlace de acceso a tu correo. No necesitas contraseña.</p>
        <p class="mps-centro"><span class="mps-link" id="mps-link-pass">Ya tengo contraseña</span></p>
      `;
      overlayEl.querySelector('#mps-btn-google').addEventListener('click', async () => {
        if (!aceptoMarcado()) return;
        await conAcciónBotón('mps-btn-google', async () => { await global.MypecarSync.auth.iniciarConGoogle(); });
      });
      overlayEl.querySelector('#mps-btn-enlace').addEventListener('click', async () => {
        const email = overlayEl.querySelector('#mps-email').value.trim();
        if (!email) { mostrarMsg('Escribe tu correo electrónico.', 'error'); return; }
        if (!aceptoMarcado()) return;
        await conAcciónBotón('mps-btn-enlace', async () => {
          await global.MypecarSync.auth.enviarEnlaceMagico(email);
          mostrarMsg('Listo. Revisa tu correo (' + escapeHtml(email) + ') y haz clic en el enlace para entrar. Si no lo ves, mira en Spam.', 'ok');
        });
      });
      overlayEl.querySelector('#mps-link-pass').addEventListener('click', renderPassword);
    }

    function renderPassword() {
      overlayEl.querySelector('#mps-zona-msg').innerHTML = '';
      const zona = overlayEl.querySelector('#mps-zona-form');
      zona.innerHTML = `
        <label class="mps-label" for="mps-email">Correo electrónico</label>
        <input class="mps-input" type="email" id="mps-email" autocomplete="username" inputmode="email" placeholder="tu@empresa.com" />
        <label class="mps-label" for="mps-pass">Contraseña</label>
        <input class="mps-input" type="password" id="mps-pass" autocomplete="current-password" placeholder="••••••••" />
        <button class="mps-btn mps-btn-primario" id="mps-btn-login" type="button">Iniciar sesión</button>
        ${filaTerminos()}
        <p class="mps-centro"><span class="mps-link" id="mps-link-volver">← Volver</span></p>
      `;
      overlayEl.querySelector('#mps-btn-login').addEventListener('click', async () => {
        const email = overlayEl.querySelector('#mps-email').value.trim();
        const pass = overlayEl.querySelector('#mps-pass').value;
        if (!email || !pass) { mostrarMsg('Completa tu correo y contraseña.', 'error'); return; }
        if (!aceptoMarcado()) return;
        await conAcciónBotón('mps-btn-login', async () => {
          await global.MypecarSync.auth.iniciarSesion(email, pass);
          renderElegirEmpresa(opciones, alTerminar);
        });
      });
      overlayEl.querySelector('#mps-link-volver').addEventListener('click', () => { overlayEl.querySelector('#mps-zona-msg').innerHTML = ''; renderPrincipal(); });
    }

    function mostrarMsg(texto, tipo) {
      const zona = overlayEl.querySelector('#mps-zona-msg');
      zona.innerHTML = `<div class="${tipo === 'error' ? 'mps-error' : 'mps-ok'}">${texto}</div>`;
    }

    async function conAcciónBotón(idBoton, fn) {
      const btn = overlayEl.querySelector('#' + idBoton);
      const original = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Un momento...';
      overlayEl.querySelector('#mps-zona-msg').innerHTML = '';
      try { await fn(); }
      catch (e) { mostrarMsg(mensajeError(e), 'error'); }
      finally { if (overlayEl.contains(btn)) { btn.disabled = false; btn.innerHTML = original; } }
    }

    if (pestañaInicial === 'password') renderPassword(); else renderPrincipal();
  }

  // ---------------------------------------------------------------------
  // Paso 2: Elegir empresa (o crear la primera)
  // ---------------------------------------------------------------------
  function renderElegirEmpresa(opciones, alTerminar) {
    overlayEl.innerHTML = `
      <div class="mps-card">
        ${marcaHtml('Empresas de tu cuenta')}
        <p class="mps-titulo">¿En qué empresa quieres trabajar hoy?</p>
        <p class="mps-subtitulo">Elige la empresa que vas a administrar. Puedes cambiar de empresa cuando quieras.</p>
        <div id="mps-lista-empresas"><p style="font-size:13px;color:#64748b;">Cargando tus empresas...</p></div>
        <div id="mps-zona-msg"></div>
        <p style="text-align:center;margin-top:14px;">
          <span class="mps-link" id="mps-link-cerrar-sesion">Cerrar sesión</span>
        </p>
      </div>
    `;
    overlayEl.querySelector('#mps-link-cerrar-sesion').addEventListener('click', async () => {
      try { await global.MypecarSync.auth.cerrarSesion(); } catch (e) {}
      renderLogin(opciones, alTerminar, 'login');
    });

    // Deja constancia en la cuenta de qué versión de los Términos aceptó (si la marcó en este equipo)
    try {
      if (localStorage.getItem(TERMINOS_KEY) === VERSION_TERMINOS && global.MypecarSync.auth.registrarAceptacion) {
        global.MypecarSync.auth.registrarAceptacion(VERSION_TERMINOS).catch(() => {});
      }
    } catch (e) {}

    cargarEmpresas();

    async function cargarEmpresas() {
      const zona = overlayEl.querySelector('#mps-lista-empresas');
      try {
        const lista = await global.MypecarSync.empresas.listarMias();
        if (!lista || lista.length === 0) {
          renderFormCrearEmpresa(true);
          return;
        }
        zona.innerHTML = '';
        if (lista.length > 4) {
          const bus = document.createElement('div');
          bus.innerHTML = '<label class="mps-label">Buscar por nombre o RUC</label><input class="mps-input" id="mps-buscar-emp" placeholder="Nombre de empresa o RUC" /><p class="mps-contador" id="mps-cont-emp"></p>';
          zona.appendChild(bus);
          const inp = bus.querySelector('#mps-buscar-emp');
          inp.addEventListener('input', () => {
            const q = inp.value.trim().toLowerCase(); let n = 0;
            zona.querySelectorAll('.mps-empresa-item').forEach(it => {
              const ok = !q || it.textContent.toLowerCase().indexOf(q) !== -1;
              it.style.display = ok ? '' : 'none'; if (ok) n++;
            });
            bus.querySelector('#mps-cont-emp').textContent = n + (n === 1 ? ' empresa disponible' : ' empresas disponibles');
          });
        }
        lista.forEach(emp => {
          const item = document.createElement('div');
          item.className = 'mps-empresa-item';
          item.innerHTML = `
            <div>
              <div class="mps-empresa-nombre">${escapeHtml(emp.nombre_comercial || emp.razon_social || 'Empresa')}</div>
              <div class="mps-empresa-ruc">RUC ${escapeHtml(emp.ruc || '-')}</div>
            </div>
            <div class="mps-ir">Trabajar aquí →</div>
          `;
          item.addEventListener('click', () => {
            global.MypecarSync.empresas.seleccionar(emp.id);
            lsSet(claveNombreEmpresa(emp.id), emp.nombre_comercial || emp.razon_social || 'Empresa');
            limpiarOverlay();
            alTerminar();
          });
          zona.appendChild(item);
        });
        const otra = document.createElement('p');
        otra.style.textAlign = 'center';
        otra.style.marginTop = '12px';
        otra.innerHTML = '<span class="mps-link" id="mps-link-otra-empresa">+ Registrar otra empresa</span>';
        zona.appendChild(otra);
        zona.querySelector('#mps-link-otra-empresa').addEventListener('click', () => renderFormCrearEmpresa(false));
      } catch (e) {
        zona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
      }
    }

    function renderFormCrearEmpresa(esLaPrimera) {
      const zona = overlayEl.querySelector('#mps-lista-empresas');
      zona.innerHTML = `
        ${esLaPrimera ? '<p style="font-size:13px;color:#64748b;margin:0 0 10px;">Todavía no tienes ninguna empresa registrada. Crea la primera:</p>' : ''}
        <label class="mps-label">RUC</label>
        <input class="mps-input" id="mps-emp-ruc" placeholder="20123456789" />
        <label class="mps-label">Razón social</label>
        <input class="mps-input" id="mps-emp-razon" placeholder="NEGOCIOS GOURMET RD S.A.C." />
        <label class="mps-label">Nombre comercial</label>
        <input class="mps-input" id="mps-emp-comercial" placeholder="Pollería Santa Clara" />
        <button class="mps-btn mps-btn-primario" id="mps-btn-crear-empresa">Guardar empresa</button>
        ${!esLaPrimera ? '<button class="mps-btn mps-btn-secundario" id="mps-btn-volver-lista">Volver a mi lista</button>' : ''}
      `;
      if (!esLaPrimera) {
        overlayEl.querySelector('#mps-btn-volver-lista').addEventListener('click', cargarEmpresas);
      }
      overlayEl.querySelector('#mps-btn-crear-empresa').addEventListener('click', async () => {
        const ruc = overlayEl.querySelector('#mps-emp-ruc').value.trim();
        const razonSocial = overlayEl.querySelector('#mps-emp-razon').value.trim();
        const nombreComercial = overlayEl.querySelector('#mps-emp-comercial').value.trim();
        const msgZona = overlayEl.querySelector('#mps-zona-msg');
        if (!razonSocial) { msgZona.innerHTML = '<div class="mps-error">Escribe al menos la razón social.</div>'; return; }
        const btn = overlayEl.querySelector('#mps-btn-crear-empresa');
        btn.disabled = true; btn.textContent = 'Guardando...';
        try {
          const emp = await global.MypecarSync.empresas.crear({ ruc, razonSocial, nombreComercial });
          global.MypecarSync.empresas.seleccionar(emp.id);
          lsSet(claveNombreEmpresa(emp.id), emp.nombre_comercial || emp.razon_social || 'Empresa');
          try { global.MypecarSync.empresas.avisar(emp.id, 'registro'); } catch (e) {}
          limpiarOverlay();
          alTerminar();
        } catch (e) {
          msgZona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
          btn.disabled = false; btn.textContent = 'Guardar empresa';
        }
      });
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------------------------------------------------------------------
  // Etiqueta fija (badge) para cambiar de empresa / cerrar sesión
  // ---------------------------------------------------------------------
  // Aviso flotante cuando la licencia está por vencer (15 días antes) o ya venció (periodo de gracia).
  function mostrarAvisoLicencia() {
    try {
      const sync = global.MypecarSync;
      if (!sync || !sync.empresas || !sync.empresas.obtenerLicencia) return;
      const emp = sync.empresas.activaId && sync.empresas.activaId();
      const lic = emp ? sync.empresas.obtenerLicencia(emp) : null;
      const esPrueba = !!(lic && lic.plan_nombre === 'prueba');
      if (!lic || lic.bloqueada || (!esPrueba && lic.dias > 15)) return;
      if (sessionStorage.getItem('mps_aviso_lic_' + emp + '_' + lic.vence_en) === 'cerrado') return;
      if (document.getElementById('mps-aviso-lic')) return;
      const f = lic.vence_en.split('-').reverse().join('/');
      let clase = 'amb', texto;
      if (esPrueba) {
        // Prueba gratuita: SIEMPRE se muestran los días que quedan (verde, luego ámbar y rojo al final).
        clase = lic.dias <= 1 ? 'roj' : (lic.dias <= 3 ? 'amb' : 'ver');
        if (lic.dias > 1) texto = '🎁 Prueba gratuita: te quedan <b>' + lic.dias + ' días</b> (hasta el ' + f + ').';
        else if (lic.dias === 1) texto = '🎁 Prueba gratuita: te queda <b>1 día</b> (hasta el ' + f + ').';
        else texto = '🎁 Prueba gratuita: <b>hoy es tu último día</b>.';
        texto += ' <span class="mps-acc" id="mps-acc-suscribir">Suscribirme</span>';
      } else if (lic.dias > 1) texto = 'Tu licencia vence en <b>' + lic.dias + ' días</b> (' + f + '). Renueva para no perder el acceso.';
      else if (lic.dias === 1) texto = 'Tu licencia vence <b>mañana</b> (' + f + '). Renueva para no perder el acceso.';
      else if (lic.dias === 0) texto = 'Tu licencia vence <b>hoy</b>. Renueva para no perder el acceso.';
      else { clase = 'roj'; texto = 'Tu licencia <b>venció el ' + f + '</b>. Te quedan <b>' + lic.diasDeGracia + (lic.diasDeGracia === 1 ? ' día' : ' días') + '</b> para renovar; después se suspenderá el acceso.'; }
      const wa = String(CONTACTO.whatsapp || '').replace(/\D/g, '');
      if (esPrueba) { /* la prueba usa el botón "Suscribirme" de arriba */ }
      else if (wa) texto += ' <a target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Hola, quiero renovar mi licencia de MYPECAR PLUS.') + '">Renovar</a>';
      else if (CONTACTO.correo) texto += ' Escríbenos a <a href="mailto:' + escapeHtml(CONTACTO.correo) + '">' + escapeHtml(CONTACTO.correo) + '</a>.';
      const div = document.createElement('div');
      div.id = 'mps-aviso-lic'; div.className = 'mps-aviso-lic ' + clase;
      div.innerHTML = '<span>' + texto + '</span><span class="x" title="Cerrar">✕</span>';
      div.querySelector('.x').addEventListener('click', () => {
        try { sessionStorage.setItem('mps_aviso_lic_' + emp + '_' + lic.vence_en, 'cerrado'); } catch (e) {}
        div.remove();
      });
      const accSus = div.querySelector('#mps-acc-suscribir');
      if (accSus) accSus.addEventListener('click', () => mostrarSuscripcion());
      document.body.appendChild(div);
    } catch (e) { /* el aviso nunca debe impedir abrir la app */ }
  }

  function montarBadge(opciones) {
    mostrarAvisoLicencia();
    unificarEncabezado();
    // Limpia lo que haya de una llamada anterior.
    ['mps-barra', 'mps-badge', 'mps-badge-menu'].forEach(id => {
      const e = document.getElementById(id); if (e && e.parentNode) e.parentNode.removeChild(e);
    });
    document.querySelectorAll('[data-mps-extra]').forEach(e => e.parentNode && e.parentNode.removeChild(e));
    const empresaIdActiva = global.MypecarSync.empresas.activaId();
    const nombre = lsGet(claveNombreEmpresa(empresaIdActiva), null) || 'Empresa activa';

    setTimeout(function () { try { invitarANombre(); } catch (e) {} }, 14000);
    // Dónde poner "← Módulos": en la barra de pestañas del encabezado, junto a "Ajustes".
    const ajustes = document.getElementById('btn-tab-settings');
    const navEl = ajustes ? ajustes.parentElement : document.querySelector('header nav');
    // Dónde cambiar de empresa: el recuadro "Sede contable" del encabezado.
    const nameEl = document.getElementById('nav-empresa-name');

    if (!navEl && !nameEl) { montarBarraRespaldo(opciones, nombre); return; }

    if (navEl) {
      const volver = document.createElement('a');
      volver.id = 'mps-volver';
      volver.setAttribute('data-mps-extra', '1');
      volver.href = 'modulos.html';
      volver.className = 'mps-pestana';
      volver.innerHTML = '<span aria-hidden="true">←</span> Módulos';
      volver.setAttribute('aria-label', 'Volver a la pantalla de módulos');
      navEl.appendChild(volver);
    }

    // Contenedor de la derecha del encabezado (donde viven los recuadros).
    const sync = document.getElementById('sync-status-cont');
    const hayCajaSede = !!(nameEl && nameEl.parentElement && /sede contable/i.test(nameEl.parentElement.textContent));
    let derecha = hayCajaSede ? nameEl.parentElement.parentElement :
      ((sync && sync.parentElement) ||
       (document.getElementById('badge-ventas') && document.getElementById('badge-ventas').parentElement) || null);
    const h1 = document.querySelector('header h1');
    if (!derecha && h1) {
      const fila = h1.closest('.justify-between') || (h1.parentElement && h1.parentElement.parentElement && h1.parentElement.parentElement.parentElement);
      if (fila) { derecha = document.createElement('div'); derecha.setAttribute('data-mps-extra', '1'); fila.appendChild(derecha); }
    }
    if (derecha) derecha.classList.add('mps-derecha');
    ['badge-ventas', 'badge-compras', 'badge-diario'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.title = 'Informativo: cuántos periodos de este módulo ya están cargados. No es un botón.';
    });

    if (hayCajaSede) {
      // El recuadro "Sede contable" se vuelve el selector de empresa.
      const box = nameEl.parentElement;
      box.classList.add('mps-selector', 'mps-caja-sel');
      box.title = 'Cambiar de empresa';
      box.setAttribute('role', 'button');
      box.tabIndex = 0;
      box.addEventListener('click', () => toggleMenu(opciones, box));
      box.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleMenu(opciones, box); } });
    } else if (derecha) {
      // Módulos sin recuadro de empresa (Personal, Activos, Reportes, Auditoría): se crean
      // los mismos recuadros que tienen los demás (Sede contable ▾ y RUC), con el mismo tamaño.
      const sede = document.createElement('div');
      sede.className = 'mps-chip mps-caja-sel mps-selector';
      sede.setAttribute('data-mps-extra', '1');
      sede.title = 'Cambiar de empresa';
      sede.innerHTML = '<small>Sede contable</small><b></b>';
      sede.querySelector('b').textContent = nombre;
      const ruc = document.createElement('div');
      ruc.className = 'mps-chip';
      ruc.setAttribute('data-mps-extra', '1');
      ruc.innerHTML = '<small>RUC SUNAT</small><b>-</b>';
      derecha.insertBefore(ruc, derecha.firstChild);
      derecha.insertBefore(sede, derecha.firstChild);
      sede.addEventListener('click', () => toggleMenu(opciones, sede));
      try {
        Promise.resolve(global.MypecarSync.empresas.listarMias()).then(l => {
          const emp = (l || []).find(x => x.id === empresaIdActiva);
          if (emp && emp.ruc) ruc.querySelector('b').textContent = emp.ruc;
        }).catch(() => {});
      } catch (e) {}
      // El nombre de la empresa en el subtítulo ya no hace falta (evita repetirlo).
      ['nav-empresa-name', 'header-empresa'].forEach(id => {
        const el = document.getElementById(id); const p = el && el.closest('p');
        if (p && p.parentElement && p.parentElement.querySelector('h1')) p.style.display = 'none';
      });
    } else if (navEl) {
      // Último recurso: una pestaña con la empresa al final de las pestañas.
      const chip = document.createElement('button');
      chip.id = 'mps-badge';
      chip.type = 'button';
      chip.setAttribute('data-mps-extra', '1');
      chip.className = 'mps-pestana';
      chip.textContent = '🏢 ' + nombre + ' ▾';
      chip.title = 'Cambiar de empresa, gestionar accesos o cerrar sesión';
      chip.addEventListener('click', () => toggleMenu(opciones, chip));
      navEl.appendChild(chip);
    }
  }

  // Respaldo: si un módulo no tuviera encabezado reconocible, se usa una barra delgada arriba.
  function montarBarraRespaldo(opciones, nombre) {
    const barra = document.createElement('div');
    barra.id = 'mps-barra';
    barra.className = 'mps-barra';
    const volver = document.createElement('a');
    volver.id = 'mps-volver';
    volver.className = 'mps-volver';
    volver.href = 'modulos.html';
    volver.textContent = '← Módulos';
    barra.appendChild(volver);
    const badge = document.createElement('div');
    badge.id = 'mps-badge';
    badge.className = 'mps-badge';
    badge.textContent = '🏢 ' + nombre + ' ▾';
    badge.addEventListener('click', () => toggleMenu(opciones, badge));
    barra.appendChild(badge);
    document.body.insertBefore(barra, document.body.firstChild);
  }

  // Menú de empresa: lista de tus empresas (nombre comercial) para cambiar,
  // y más abajo "Gestionar accesos" (solo dueño) y "Cerrar sesión".
  async function toggleMenu(opciones, ancla) {
    const existente = document.getElementById('mps-badge-menu');
    if (existente) { existente.parentNode.removeChild(existente); return; }
    const menu = document.createElement('div');
    menu.id = 'mps-badge-menu';
    menu.className = 'mps-badge-menu';
    const r = ancla ? ancla.getBoundingClientRect() : null;
    if (r) {
      menu.style.top = Math.round(r.bottom + 6) + 'px';
      menu.style.bottom = 'auto';
      const derecha = Math.max(8, Math.round(window.innerWidth - r.right));
      menu.style.right = derecha + 'px';
    }
    menu.innerHTML = '<div class="mps-menu-carga">Cargando…</div>';
    document.body.appendChild(menu);

    const empresaId = global.MypecarSync.empresas.activaId();
    let esOwner = false, lista = [], miNombre = '';
    try { esOwner = await global.MypecarSync.empresas.esOwner(empresaId); } catch (e) {}
    try { miNombre = await global.MypecarSync.empresas.miNombre(empresaId); } catch (e) {}
    try { lista = (await global.MypecarSync.empresas.listarMias()) || []; } catch (e) {}
    if (!menu.parentNode) return; // se cerró mientras cargaba

    const nombreDe = emp => emp.nombre_comercial || emp.razon_social || 'Empresa';
    const filas = lista.map(emp => `
      <div class="mps-menu-emp${emp.id === empresaId ? ' activa' : ''}" data-emp="${escapeHtml(emp.id)}">
        <span>${emp.id === empresaId ? '✓ ' : ''}${escapeHtml(nombreDe(emp))}</span>
        <small>RUC ${escapeHtml(emp.ruc || '-')}</small>
      </div>`).join('');
    menu.innerHTML = `
      ${lista.length ? '<div class="mps-menu-titulo">Cambiar de empresa</div>' + filas + '<hr class="mps-menu-sep">' : ''}
      <div id="mps-menu-nombre" class="mps-menu-item">✏️ Tu nombre: <b>${escapeHtml(miNombre || 'sin poner')}</b></div>
      ${esOwner ? '<div id="mps-menu-accesos" class="mps-menu-item">Gestionar accesos</div>' : ''}
      ${esOwner ? '<div id="mps-menu-respaldo" class="mps-menu-item">Descargar respaldo de la empresa</div>' : ''}
      ${esOwner ? '<div id="mps-menu-restaurar" class="mps-menu-item">Restaurar respaldo…</div>' : ''}
      <div id="mps-menu-nueva" class="mps-menu-item">+ Registrar otra empresa</div>
      <div id="mps-menu-salir" class="mps-menu-item">Cerrar sesión</div>
    `;

    menu.querySelectorAll('.mps-menu-emp').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-emp');
        if (id === empresaId) { menu.parentNode && menu.parentNode.removeChild(menu); return; }
        const emp = lista.find(x => x.id === id);
        try { global.MypecarSync.empresas.seleccionar(id); } catch (e) { return; }
        if (emp) lsSet(claveNombreEmpresa(id), nombreDe(emp));
        // Recarga para que todo el módulo quede con los datos de la empresa elegida.
        location.reload();
      });
    });
    const nom = menu.querySelector('#mps-menu-nombre');
    if (nom) nom.addEventListener('click', () => { menu.parentNode.removeChild(menu); pedirMiNombre(empresaId, miNombre, false); });
    const acc = menu.querySelector('#mps-menu-accesos');
    if (acc) acc.addEventListener('click', () => {
      menu.parentNode.removeChild(menu);
      renderGestionarAccesos(opciones, empresaId);
    });
    const rest = menu.querySelector('#mps-menu-restaurar');
    if (rest) rest.addEventListener('click', () => {
      menu.parentNode.removeChild(menu);
      abrirRestaurarRespaldo();
    });
    const resp = menu.querySelector('#mps-menu-respaldo');
    if (resp) resp.addEventListener('click', () => {
      menu.parentNode.removeChild(menu);
      descargarRespaldoEmpresa();
    });
    menu.querySelector('#mps-menu-nueva').addEventListener('click', () => {
      menu.parentNode.removeChild(menu);
      mostrarFlujoCompleto(opciones, () => location.reload());
    });
    menu.querySelector('#mps-menu-salir').addEventListener('click', async () => {
      menu.parentNode.removeChild(menu);
      try { await global.MypecarSync.auth.cerrarSesion(); } catch (e) {}
      lsSet(EMPRESA_NOMBRE_KEY, null);
      location.reload();
    });
    setTimeout(() => {
      function cerrar(ev) {
        if (ev.type === 'keydown' && ev.key !== 'Escape') return;
        if (ev.type === 'click' && (menu.contains(ev.target) || (ancla && ancla.contains(ev.target)))) return;
        if (menu.parentNode) menu.parentNode.removeChild(menu);
        document.removeEventListener('click', cerrar);
        document.removeEventListener('keydown', cerrar);
      }
      document.addEventListener('click', cerrar);
      document.addEventListener('keydown', cerrar);
    }, 0);
  }

  // ---------------------------------------------------------------------
  // "Tu nombre" (2026-12-01): para que los avisos de trabajo en equipo digan "María guardó cambios…" y no "Otra persona".
  // ---------------------------------------------------------------------
  function pedirMiNombre(empresaId, actual, invitacion) {
    if (document.getElementById('mps-tu-nombre')) return;
    const ov = document.createElement('div');
    ov.id = 'mps-tu-nombre'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Tu nombre');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147482500;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
    ov.innerHTML = '<div style="background:#fff;border-radius:18px;max-width:400px;width:100%;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.35)">' +
      '<div style="font-size:18px;font-weight:800;color:#0f172a">¿Cómo te llamas?</div>' +
      '<p style="font-size:14px;line-height:1.5;color:#475569;margin:8px 0 12px">' + (invitacion ? 'Varias personas usan esta empresa. ' : '') + 'Tu nombre aparecerá en los avisos de tus compañeros, por ejemplo: <i>«María guardó cambios en las ventas»</i>.</p>' +
      '<input id="mps-tu-nombre-input" type="text" maxlength="60" autocomplete="name" placeholder="Ej: María Pérez" style="width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:12px;padding:12px;font-size:16px">' +
      '<div id="mps-tu-nombre-msg" style="font-size:12.5px;color:#b91c1c;min-height:16px;margin-top:6px"></div>' +
      '<div style="display:flex;gap:8px;margin-top:8px"><button id="mps-tu-nombre-ok" type="button" style="flex:1;background:#16a34a;color:#fff;border:0;border-radius:12px;padding:12px;font-weight:800;font-size:15px;cursor:pointer">Guardar</button>' +
      '<button id="mps-tu-nombre-no" type="button" style="background:#f1f5f9;color:#334155;border:0;border-radius:12px;padding:12px 16px;font-weight:700;font-size:15px;cursor:pointer">' + (invitacion ? 'Ahora no' : 'Cancelar') + '</button></div></div>';
    document.body.appendChild(ov);
    const inp = ov.querySelector('#mps-tu-nombre-input'); inp.value = actual || ''; inp.focus();
    function cerrar(posponer) { if (posponer) { try { document.cookie = 'mpnom_' + empresaId + '=1; max-age=' + (30 * 86400) + '; path=/; SameSite=Lax; Secure'; } catch (e) {} } ov.remove(); }
    ov.querySelector('#mps-tu-nombre-no').onclick = function () { cerrar(invitacion); };
    async function guardar() {
      const msg = ov.querySelector('#mps-tu-nombre-msg'); msg.textContent = '';
      try { await global.MypecarSync.empresas.guardarMiNombre(empresaId, inp.value); cerrar(false); try { document.cookie = 'mpnom_' + empresaId + '=1; max-age=' + (365 * 86400) + '; path=/; SameSite=Lax; Secure'; } catch (e) {} }
      catch (e) { msg.textContent = 'No se pudo guardar. Revisa tu conexión e inténtalo otra vez.'; }
    }
    ov.querySelector('#mps-tu-nombre-ok').onclick = guardar;
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') guardar(); if (ev.key === 'Escape') cerrar(invitacion); });
  }
  // Si en la empresa hay 2 o más personas y esta todavía no puso su nombre, se lo pide UNA vez (se pospone 30 días con "Ahora no").
  async function invitarANombre() {
    try {
      const S = global.MypecarSync; if (!S || !S.empresas) return;
      const empresaId = S.empresas.activaId(); if (!empresaId) return;
      if (document.cookie.indexOf('mpnom_' + empresaId + '=') >= 0) return;
      if (document.getElementById('mps-login') || document.querySelector('.mps-overlay') || document.getElementById('mpn-aviso') || document.getElementById('mpi-aviso')) { setTimeout(invitarANombre, 6000); return; }
      const nombre = await S.empresas.miNombre(empresaId); if (nombre) return;
      if ((await S.empresas.cantidadMiembros(empresaId)) < 2) return;
      pedirMiNombre(empresaId, '', true);
    } catch (e) { /* no crítico */ }
  }

  // ---------------------------------------------------------------------
  // Respaldo de la empresa (2026-11-24). El plan gratuito de Supabase NO hace copias de seguridad: este botón (menú de la
  // empresa, solo dueño) descarga TODO lo guardado en la nube de la empresa activa a un archivo .json, y un aviso
  // recuerda hacerlo cada 30 días (o a la semana si nunca se ha hecho).
  // ---------------------------------------------------------------------
  function avisoRespaldo(texto, tipo) {
    let el = document.getElementById('mps-aviso-respaldo-msg');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mps-aviso-respaldo-msg';
      el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:2147482000;max-width:92vw;padding:12px 18px;border-radius:12px;font:700 14px Manrope,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)';
      document.body.appendChild(el);
    }
    el.style.background = tipo === 'error' ? '#b91c1c' : '#0b5d52'; el.style.color = '#fff';
    el.textContent = texto;
    clearTimeout(el._t); el._t = setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 9000);
  }
  async function descargarRespaldoEmpresa() {
    try {
      avisoRespaldo('Preparando el respaldo… no cierres esta pantalla.');
      const r = await global.MypecarSync.seguridad.respaldoCompleto();
      avisoRespaldo('✔ Respaldo descargado: ' + r.nombre + ' (' + r.registros + ' registros de ' + r.apps + ' módulo(s)). Guárdalo en un lugar seguro, fuera de este equipo.');
      const b = document.getElementById('mps-banner-respaldo'); if (b && b.parentNode) b.parentNode.removeChild(b);
    } catch (e) {
      avisoRespaldo('No se pudo descargar el respaldo: ' + ((e && e.message) || e), 'error');
    }
  }
  // Restaurar un respaldo (2026-11-24): solo el dueño y solo el respaldo de ESTA misma empresa. Pide confirmar escribiendo el
  // RUC, descarga primero un respaldo automático de lo que hay ahora, y recién entonces restaura.
  function abrirRestaurarRespaldo() {
    const S = global.MypecarSync;
    const empresaId = S.empresas.activaId();
    const ov = document.createElement('div');
    ov.id = 'mps-restaurar';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;padding:14px;font-family:Manrope,Segoe UI,system-ui,sans-serif';
    document.body.appendChild(ov);
    const caja = (html) => { ov.innerHTML = '<div style="background:#fff;border-radius:18px;max-width:520px;width:100%;max-height:92vh;overflow:auto;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.35);color:#0f172a">' + html + '</div>'; };
    const cerrar = () => { if (ov.parentNode) ov.parentNode.removeChild(ov); };
    const btn = (id, txt, estilo) => '<button id="' + id + '" style="' + (estilo || '') + ';border-radius:12px;padding:11px 14px;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit">' + txt + '</button>';
    const PRIM = 'border:0;background:#0b5d52;color:#fff', SEC = 'border:1px solid #94a3b8;background:#fff;color:#334155', PELIGRO = 'border:0;background:#b91c1c;color:#fff';
    const titulo = (t) => '<div style="font-size:19px;font-weight:800;margin-bottom:8px">' + t + '</div>';

    function paso1() {
      caja(titulo('Restaurar un respaldo') +
        '<p style="font-size:14.5px;line-height:1.5;color:#334155;margin:0 0 12px">Elige el archivo <b>MYPECAR_respaldo_RUC_fecha.json</b> que descargaste de <b>esta misma empresa</b>. Antes de restaurar, el sistema descarga solo un respaldo de lo que hay ahora, por si te equivocas.</p>' +
        '<input id="mps-rest-archivo" type="file" accept=".json,application/json" style="display:block;width:100%;margin-bottom:14px;font-size:14px">' +
        '<div id="mps-rest-msg"></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">' + btn('mps-rest-cancelar', 'Cancelar', SEC) + '</div>');
      ov.querySelector('#mps-rest-cancelar').onclick = cerrar;
      ov.querySelector('#mps-rest-archivo').onchange = async (ev) => {
        const msg = ov.querySelector('#mps-rest-msg');
        const archivo = ev.target.files && ev.target.files[0];
        if (!archivo) return;
        msg.innerHTML = '<p style="font-size:14px;color:#334155">Revisando el archivo…</p>';
        let obj = null;
        try { obj = JSON.parse(await archivo.text()); } catch (e) { msg.innerHTML = '<p style="font-size:14px;color:#b91c1c;font-weight:700">El archivo no se pudo leer: no es un JSON válido.</p>'; return; }
        let datos = null;
        try { datos = await S.empresas.obtenerDatos(empresaId); } catch (e) { msg.innerHTML = '<p style="font-size:14px;color:#b91c1c;font-weight:700">No se pudieron leer los datos de la empresa (¿hay internet?).</p>'; return; }
        const v = S.seguridad.validarRespaldo(obj, empresaId, datos);
        if (!v.ok) { msg.innerHTML = '<p style="font-size:14.5px;line-height:1.5;color:#b91c1c;font-weight:700;margin:0">' + escapeHtml(v.motivo) + '</p>'; return; }
        paso2(obj, v.resumen, datos, archivo.name);
      };
    }

    function paso2(obj, resumen, datos, nombreArchivo) {
      const ruc = String((datos && datos.ruc) || '').trim();
      const palabra = ruc || 'RESTAURAR';
      const fecha = resumen.generadoEl ? new Date(resumen.generadoEl).toLocaleString('es-PE') : 'fecha desconocida';
      const apps = Object.keys(resumen.porApp).sort().map(a => escapeHtml(a) + ': ' + resumen.porApp[a]).join(' · ');
      caja(titulo('¿Estás seguro?') +
        '<p style="font-size:14.5px;line-height:1.5;color:#334155;margin:0 0 8px">Vas a restaurar <b>' + escapeHtml((datos && (datos.razonSocial || datos.nombreComercial)) || 'la empresa') + '</b>' + (ruc ? ' (RUC ' + escapeHtml(ruc) + ')' : '') + ' con el respaldo de <b>' + escapeHtml(fecha) + '</b>.</p>' +
        '<div style="background:#f1f5f9;border-radius:12px;padding:10px 12px;font-size:13.5px;line-height:1.5;margin-bottom:10px"><b>' + resumen.registros + ' registros</b> en el respaldo<br><span style="color:#475569">' + apps + '</span><br><span style="color:#64748b;font-size:12.5px">Archivo: ' + escapeHtml(nombreArchivo) + '</span></div>' +
        '<p style="font-size:14px;line-height:1.5;color:#7f1d1d;background:#fee2e2;border-radius:12px;padding:10px 12px;margin:0 0 10px">⚠ Lo que hay hoy en la nube de esta empresa será <b>reemplazado</b> por lo del respaldo, <b>para todas las personas</b> que la usan. Primero se descargará un respaldo de lo de hoy (archivo <b>ANTES_DE_RESTAURAR_…</b>); guárdalo.</p>' +
        '<label style="display:flex;gap:8px;align-items:flex-start;font-size:13.5px;line-height:1.45;margin-bottom:12px;color:#334155"><input id="mps-rest-posteriores" type="checkbox" style="margin-top:3px"> <span>Quitar también lo registrado <b>después</b> de la fecha del respaldo (volver exactamente a como estaba). Si no lo marcas, lo posterior se conserva.</span></label>' +
        '<label style="display:block;font-size:13.5px;font-weight:700;margin-bottom:4px">Para continuar escribe ' + (ruc ? 'el RUC de la empresa (<b>' + escapeHtml(ruc) + '</b>)' : '<b>RESTAURAR</b>') + ':</label>' +
        '<input id="mps-rest-confirma" autocomplete="off" style="width:100%;box-sizing:border-box;border:1px solid #94a3b8;border-radius:10px;padding:10px 12px;font-size:15px;margin-bottom:12px;font-family:inherit">' +
        '<div id="mps-rest-msg"></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">' + btn('mps-rest-atras', 'Atrás', SEC) + btn('mps-rest-ir', 'Restaurar', PELIGRO + ';opacity:.45') + '</div>');
      const ir = ov.querySelector('#mps-rest-ir'), inp = ov.querySelector('#mps-rest-confirma');
      ir.disabled = true;
      inp.oninput = () => { const ok = inp.value.trim().toUpperCase() === palabra.toUpperCase(); ir.disabled = !ok; ir.style.opacity = ok ? '1' : '.45'; };
      ov.querySelector('#mps-rest-atras').onclick = paso1;
      ir.onclick = async () => {
        if (inp.value.trim().toUpperCase() !== palabra.toUpperCase()) return;
        const eliminar = ov.querySelector('#mps-rest-posteriores').checked;
        caja(titulo('Restaurando…') + '<p id="mps-rest-prog" style="font-size:14.5px;line-height:1.5;color:#334155;margin:0">Preparando…</p><p style="font-size:13px;color:#64748b;margin:10px 0 0">No cierres esta pantalla ni apagues el equipo.</p>');
        try {
          const r = await S.seguridad.restaurarRespaldo(obj, { eliminarPosteriores: eliminar, alProgreso: (t) => { const el = ov.querySelector('#mps-rest-prog'); if (el) el.textContent = t; } });
          caja(titulo('✔ Restauración completa') +
            '<p style="font-size:14.5px;line-height:1.5;color:#334155;margin:0 0 10px">Se restauraron <b>' + r.restaurados + '</b> registros' + (r.eliminados ? ' y se quitaron ' + r.eliminados + ' posteriores' : '') + '.' +
            (r.respaldoPrevio ? '<br>Tu información de antes quedó en el archivo <b>' + escapeHtml(r.respaldoPrevio) + '</b> (guárdalo por si te equivocaste).' : '') + '</p>' +
            '<p style="font-size:13.5px;color:#64748b;margin:0 0 12px">La página se recargará para mostrar los datos restaurados. Si otras personas tienen la empresa abierta, deben recargar.</p>' +
            '<div style="display:flex;justify-content:flex-end">' + btn('mps-rest-recargar', 'Recargar ahora', PRIM) + '</div>');
          ov.querySelector('#mps-rest-recargar').onclick = () => location.reload();
          setTimeout(() => location.reload(), 6000);
        } catch (e) {
          caja(titulo('No se completó') + '<p style="font-size:14.5px;line-height:1.5;color:#b91c1c;font-weight:700;margin:0 0 12px">' + escapeHtml((e && e.message) || String(e)) + '</p>' +
            '<p style="font-size:13.5px;color:#64748b;margin:0 0 12px">Por seguridad, recarga la página antes de seguir trabajando.</p>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px">' + btn('mps-rest-cerrar', 'Cerrar', SEC) + btn('mps-rest-recargar', 'Recargar', PRIM) + '</div>');
          ov.querySelector('#mps-rest-cerrar').onclick = cerrar;
          ov.querySelector('#mps-rest-recargar').onclick = () => location.reload();
        }
      };
    }
    paso1();
  }
  async function avisarRespaldoPendiente() {
    try {
      if (!global.MypecarSync || !global.MypecarSync.seguridad || !navigator.onLine) return;
      const empresaId = global.MypecarSync.empresas.activaId();
      if (!empresaId || document.getElementById('mps-banner-respaldo')) return;
      if (!(await global.MypecarSync.empresas.esOwner(empresaId))) return;
      const st = global.MypecarSync.seguridad.estadoRespaldo(empresaId);
      if (st.aplazadoHasta && Date.parse(st.aplazadoHasta) > Date.now()) return;
      const toca = st.diasDesdeUltimo === null ? st.diasDesdeVisto >= 7 : st.diasDesdeUltimo >= 30;
      if (!toca) return;
      const msg = st.diasDesdeUltimo === null ? 'Aún no has descargado un respaldo de tu empresa.' : 'Hace ' + st.diasDesdeUltimo + ' días que no descargas un respaldo de tu empresa.';
      const b = document.createElement('div');
      b.id = 'mps-banner-respaldo';
      b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147481000;display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between;max-width:760px;margin:0 auto;background:#fef3c7;color:#78350f;border:1px solid #f59e0b;border-radius:14px;padding:11px 14px;font:700 14px Manrope,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)';
      b.innerHTML = '<span>🛟 ' + msg + ' Tus datos están en la nube, pero esa copia no es un respaldo.</span>' +
        '<span style="display:flex;gap:8px"><button id="mps-resp-ahora" style="border:0;background:#0b5d52;color:#fff;border-radius:10px;padding:8px 12px;font-weight:800;cursor:pointer">Descargar respaldo</button>' +
        '<button id="mps-resp-luego" style="border:1px solid #b45309;background:transparent;color:#78350f;border-radius:10px;padding:8px 12px;font-weight:800;cursor:pointer">Más tarde</button></span>';
      document.body.appendChild(b);
      b.querySelector('#mps-resp-ahora').onclick = descargarRespaldoEmpresa;
      b.querySelector('#mps-resp-luego').onclick = () => { global.MypecarSync.seguridad.aplazarAvisoRespaldo(empresaId, 3); if (b.parentNode) b.parentNode.removeChild(b); };
    } catch (e) { /* el aviso es opcional */ }
  }

  // ---------------------------------------------------------------------
  // Panel "Gestionar accesos" (2026-09-16) — solo para el dueño (Contador
  // Jefe). Muestra la lista de miembros de la empresa activa y, para cada
  // uno que no sea dueño, una casilla por cada una de las 10 apps para
  // decidir si puede entrar o no. El dueño siempre tiene acceso a todo, así
  // que no se le muestran casillas — no tendría efecto quitárselas.
  // ---------------------------------------------------------------------
  const APPS_MYPECAR = [
    { app: 'ventas', etiqueta: '01 Ventas' },
    { app: 'compras', etiqueta: '02 Compras' },
    { app: 'caja', etiqueta: '03 Caja y Bancos' },
    { app: 'diario', etiqueta: '04 Libro Diario' },
    { app: 'personal', etiqueta: '05 Personal' },
    { app: 'activos', etiqueta: '06 Activos Fijos' },
    { app: 'reportes', etiqueta: '07 Reportes' },
    { app: 'auditoria', etiqueta: '08 Auditoría' },
    { app: 'inventario', etiqueta: '09 Inventario' },
    { app: 'produccion', etiqueta: '10 Producción' }
  ];

  function renderGestionarAccesos(opciones, empresaId) {
    limpiarOverlay();
    overlayEl = document.createElement('div');
    overlayEl.className = 'mps-overlay';
    liberarPagina();
    document.body.appendChild(overlayEl);
    overlayEl.innerHTML = `
      <div class="mps-card" style="max-width:470px;">
        <p class="mps-titulo">Gestionar accesos</p>
        <p class="mps-subtitulo">Elige qué módulos puede usar cada persona. Tú, como dueño, entras a todos.</p>
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:9px 12px;margin-bottom:10px;background:#f8fafc;">
          <label class="mps-label" style="margin-top:0;">Agregar persona</label>
          <details style="margin:0 0 6px;"><summary style="font-size:12px;color:#0f766e;cursor:pointer;">¿Cómo funciona?</summary><p style="font-size:12px;color:#64748b;margin:4px 0 0;line-height:1.4;">Escribe su correo y pulsa Agregar. Si todavía no tiene cuenta, queda como invitación pendiente y se vincula sola cuando cree su cuenta con ese mismo correo.</p></details>
          <div style="display:flex;gap:8px;">
            <input class="mps-input" id="mps-agregar-correo" placeholder="correo@ejemplo.com" style="margin:0;flex:1 1 auto;min-width:0;width:auto;min-height:40px;" />
            <button class="mps-btn mps-btn-primario" id="mps-btn-agregar-correo" style="margin:0;white-space:nowrap;padding:0 14px;width:auto;flex:0 0 auto;min-height:40px;font-size:13px;">Agregar</button>
          </div>
          <div id="mps-zona-msg-agregar"></div>
        </div>
        <div id="mps-zona-invitaciones"></div>
        <div id="mps-zona-miembros"><p style="font-size:13px;color:#64748b;">Cargando miembros...</p></div>
        <div id="mps-zona-msg"></div>
        <p style="text-align:center;margin-top:16px;">
          <span class="mps-link" id="mps-link-volver-accesos">Volver</span>
        </p>
      </div>
    `;
    overlayEl.querySelector('#mps-link-volver-accesos').addEventListener('click', () => {
      limpiarOverlay();
      montarBadge(opciones);
    });
    overlayEl.querySelector('#mps-btn-agregar-correo').addEventListener('click', async () => {
      const input = overlayEl.querySelector('#mps-agregar-correo');
      const correo = input.value.trim();
      const msgZona = overlayEl.querySelector('#mps-zona-msg-agregar');
      msgZona.innerHTML = '';
      if (!correo) { msgZona.innerHTML = '<div class="mps-error">Escribe un correo.</div>'; return; }
      const btn = overlayEl.querySelector('#mps-btn-agregar-correo');
      btn.disabled = true; btn.textContent = 'Agregando...';
      try {
        const resultado = await global.MypecarSync.empresas.agregarMiembroPorCorreo(empresaId, correo, 'asistente');
        if (resultado && resultado.ok) {
          if (resultado.estado === 'pendiente') {
            msgZona.innerHTML = `<div class="mps-ok">${escapeHtml(correo)} todavía no tiene cuenta — quedó como invitación pendiente. En cuanto cree su cuenta con ese correo, quedará vinculada sola. Mientras tanto, ya puedes marcarle qué apps podrá usar, más abajo.</div>`;
          } else {
            msgZona.innerHTML = `<div class="mps-ok">${escapeHtml(correo)} fue agregado/a. Ahora marca qué apps puede usar, más abajo.</div>`;
          }
          input.value = '';
          cargarMiembros();
          cargarInvitacionesPendientes();
        } else {
          const motivo = resultado && resultado.motivo;
          const textos = {
            ya_es_miembro: 'Esa persona ya tiene acceso a esta empresa — búscala en la lista de abajo.',
            ya_invitado: 'Ya hay una invitación pendiente para ese correo — búscala en "Invitaciones pendientes", más abajo.',
            no_autorizado: 'Solo el dueño de la empresa puede agregar personas.',
            rol_invalido: 'Ocurrió un problema interno al agregar a esa persona.'
          };
          msgZona.innerHTML = `<div class="mps-error">${textos[motivo] || 'No se pudo agregar a esa persona.'}</div>`;
        }
      } catch (e) {
        msgZona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
      } finally {
        btn.disabled = false; btn.textContent = 'Agregar';
      }
    });
    cargarMiembros();
    cargarInvitacionesPendientes();

    async function cargarInvitacionesPendientes() {
      const zona = overlayEl.querySelector('#mps-zona-invitaciones');
      try {
        const invitaciones = await global.MypecarSync.empresas.listarInvitacionesPendientes(empresaId);
        if (!invitaciones || invitaciones.length === 0) { zona.innerHTML = ''; return; }
        const filas = invitaciones.map(inv => {
          const permitidas = new Set(inv.apps_permitidas || []);
          const casillas = APPS_MYPECAR.map(a => `
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#334155;padding:2px 0;">
              <input type="checkbox" data-app="${a.app}" ${permitidas.has(a.app) ? 'checked' : ''} />
              ${a.etiqueta}
            </label>
          `).join('');
          return `
            <div class="mps-invitacion-card" data-invitacion-id="${escapeHtml(inv.id)}" style="border:1px dashed #cbd5e1;border-radius:10px;padding:12px 14px;margin-bottom:10px;background:#fffbeb;">
              <div class="mps-empresa-nombre" style="font-size:13.5px;">${escapeHtml(inv.correo)}</div>
              <div class="mps-empresa-ruc" style="margin-bottom:6px;">Invitación pendiente — todavía no crea su cuenta</div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 6px;">${casillas}</div>
              <div style="display:flex;gap:8px;margin-top:10px;">
                <button class="mps-btn mps-btn-primario" style="padding:6px 10px;font-size:12px;min-height:32px;margin-top:0;" data-guardar-invitacion="${escapeHtml(inv.id)}">Guardar</button>
                <button class="mps-btn mps-btn-secundario" style="padding:6px 10px;font-size:12px;min-height:32px;margin-top:0;" data-cancelar-invitacion="${escapeHtml(inv.id)}">Cancelar invitación</button>
              </div>
            </div>
          `;
        }).join('');
        zona.innerHTML = `<p class="mps-label" style="margin-top:0;">Invitaciones pendientes</p>${filas}`;
        zona.querySelectorAll('[data-guardar-invitacion]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const invId = btn.dataset.guardarInvitacion;
            const card = zona.querySelector(`.mps-invitacion-card[data-invitacion-id="${invId}"]`);
            const seleccionadas = Array.from(card.querySelectorAll('input[type="checkbox"]:checked')).map(i => i.dataset.app);
            const textoOriginal = btn.textContent;
            btn.disabled = true; btn.textContent = 'Guardando...';
            const msgZona = overlayEl.querySelector('#mps-zona-msg');
            msgZona.innerHTML = '';
            try {
              await global.MypecarSync.empresas.actualizarAppsInvitacionPendiente(invId, seleccionadas, empresaId);
              msgZona.innerHTML = '<div class="mps-ok">Apps de la invitación actualizadas.</div>';
            } catch (e) {
              msgZona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
            } finally {
              btn.disabled = false; btn.textContent = textoOriginal;
            }
          });
        });
        zona.querySelectorAll('[data-cancelar-invitacion]').forEach(btn => {
          btn.addEventListener('click', async () => {
            if (!confirm('¿Cancelar esta invitación pendiente? Si esa persona ya tiene el enlace o intenta registrarse después, no quedará vinculada automáticamente a tu empresa.')) return;
            const invId = btn.dataset.cancelarInvitacion;
            try {
              await global.MypecarSync.empresas.cancelarInvitacionPendiente(invId, empresaId);
              cargarInvitacionesPendientes();
            } catch (e) {
              overlayEl.querySelector('#mps-zona-msg').innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
            }
          });
        });
      } catch (e) {
        // No es crítico: si falla (ej. todavía no se corrió el script SQL
        // nuevo), simplemente no se muestra esta sección.
        zona.innerHTML = '';
      }
    }

    async function cargarMiembros() {
      const zona = overlayEl.querySelector('#mps-zona-miembros');
      try {
        const miembros = await global.MypecarSync.empresas.listarMiembros(empresaId);
        if (!miembros || miembros.length === 0) {
          zona.innerHTML = '<p style="font-size:13px;color:#64748b;">No se encontraron miembros.</p>';
          return;
        }
        zona.innerHTML = '';
        miembros.forEach(m => {
          const card = document.createElement('div');
          card.style.cssText = 'border:1px solid #e2e8f0;border-radius:10px;padding:9px 12px;margin-bottom:8px;';
          if (m.rol === 'owner') {
            card.innerHTML = `
              <div class="mps-empresa-nombre" style="font-size:13.5px;">${escapeHtml(m.email)}</div>
              <div class="mps-empresa-ruc" style="margin-bottom:6px;">Dueño de la empresa — acceso a todas las apps</div>
              <button class="mps-btn mps-btn-secundario" style="padding:6px 10px;font-size:12px;min-height:32px;margin-top:0;" data-quitar-dueno="${escapeHtml(m.user_id)}">Quitar como dueño(a)</button>
            `;
            card.querySelector('[data-quitar-dueno]').addEventListener('click', async () => {
              if (!confirm(`¿Quitarle el rol de dueño(a) a ${m.email}? Quedará como asistente, sin acceso a "Gestionar accesos", y tendrás que marcarle qué apps puede usar.`)) return;
              const btn = card.querySelector('[data-quitar-dueno]');
              const textoOriginal = btn.textContent;
              btn.disabled = true; btn.textContent = 'Aplicando...';
              const msgZona = overlayEl.querySelector('#mps-zona-msg');
              msgZona.innerHTML = '';
              try {
                const resultado = await global.MypecarSync.empresas.quitarCodueno(empresaId, m.user_id, 'asistente');
                if (resultado && resultado.ok) {
                  msgZona.innerHTML = `<div class="mps-ok">${escapeHtml(m.email)} ya no es dueño(a). Ahora puedes marcarle qué apps puede usar.</div>`;
                  cargarMiembros();
                } else {
                  const motivo = resultado && resultado.motivo;
                  const textos = {
                    ultimo_dueno: 'No se puede quitar: es el único dueño que queda. Primero nombra a otra persona como co-dueño(a).',
                    no_autorizado: 'Solo el dueño de la empresa puede hacer este cambio.',
                    no_encontrado: 'No se encontró a esa persona.'
                  };
                  msgZona.innerHTML = `<div class="mps-error">${textos[motivo] || 'No se pudo completar el cambio.'}</div>`;
                  btn.disabled = false; btn.textContent = textoOriginal;
                }
              } catch (e) {
                msgZona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
                btn.disabled = false; btn.textContent = textoOriginal;
              }
            });
          } else {
            const permitidas = new Set(m.apps_permitidas || []);
            const casillas = APPS_MYPECAR.map(a => `
              <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#334155;padding:2px 0;">
                <input type="checkbox" data-app="${a.app}" ${permitidas.has(a.app) ? 'checked' : ''} />
                ${a.etiqueta}
              </label>
            `).join('');
            card.innerHTML = `
              <div class="mps-empresa-nombre" style="font-size:13.5px;">${escapeHtml(m.email)}</div>
              <div class="mps-empresa-ruc" style="margin-bottom:6px;">${escapeHtml(m.rol)}</div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 6px;">${casillas}</div>
              <div style="display:flex;gap:8px;margin-top:10px;">
                <button class="mps-btn mps-btn-primario" style="padding:6px 10px;font-size:12px;min-height:32px;margin-top:0;" data-guardar="${escapeHtml(m.user_id)}">Guardar</button>
                <button class="mps-btn mps-btn-secundario" style="padding:6px 10px;font-size:12px;min-height:32px;margin-top:0;" data-hacer-dueno="${escapeHtml(m.user_id)}">Hacer también dueño(a)</button>
              </div>
            `;
            card.querySelector('[data-guardar]').addEventListener('click', async (ev) => {
              const btn = ev.target;
              const seleccionadas = Array.from(card.querySelectorAll('input[type="checkbox"]:checked')).map(i => i.dataset.app);
              const textoOriginal = btn.textContent;
              btn.disabled = true; btn.textContent = 'Guardando...';
              const msgZona = overlayEl.querySelector('#mps-zona-msg');
              msgZona.innerHTML = '';
              try {
                await global.MypecarSync.empresas.actualizarPermisosApp(empresaId, m.user_id, seleccionadas);
                msgZona.innerHTML = `<div class="mps-ok">Permisos de ${escapeHtml(m.email)} actualizados.</div>`;
              } catch (e) {
                msgZona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
              } finally {
                btn.disabled = false; btn.textContent = textoOriginal;
              }
            });
            card.querySelector('[data-hacer-dueno]').addEventListener('click', async () => {
              if (!confirm(`¿Nombrar a ${m.email} también como dueño(a) de la empresa? Tendrá acceso total a las 9 apps y podrá gestionar accesos de todo el equipo, igual que tú.`)) return;
              const btn = card.querySelector('[data-hacer-dueno]');
              const textoOriginal = btn.textContent;
              btn.disabled = true; btn.textContent = 'Aplicando...';
              const msgZona = overlayEl.querySelector('#mps-zona-msg');
              msgZona.innerHTML = '';
              try {
                const resultado = await global.MypecarSync.empresas.hacerCodueno(empresaId, m.user_id);
                if (resultado && resultado.ok) {
                  msgZona.innerHTML = `<div class="mps-ok">${escapeHtml(m.email)} ahora también es dueño(a) de la empresa.</div>`;
                  cargarMiembros();
                } else {
                  msgZona.innerHTML = '<div class="mps-error">No se pudo completar el cambio.</div>';
                  btn.disabled = false; btn.textContent = textoOriginal;
                }
              } catch (e) {
                msgZona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
                btn.disabled = false; btn.textContent = textoOriginal;
              }
            });
          }
          zona.appendChild(card);
        });
      } catch (e) {
        zona.innerHTML = `<div class="mps-error">${mensajeError(e)}</div>`;
      }
    }
  }

  // Cerrar sesión desde cualquier parte (la usa el menú inferior del celular)
  async function cerrarSesion() {
    try { await global.MypecarSync.auth.cerrarSesion(); } catch (e) {}
    try { lsSet(EMPRESA_NOMBRE_KEY, null); } catch (e) {}
    location.reload();
  }
  global.MypecarLogin = { asegurarAcceso, pedirMiNombre, invitarANombre, cerrarSesion }; // (pedirMiNombre e invitarANombre se exponen también para pruebas)
})(window);
