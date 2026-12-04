/* MYPECAR PLUS — Vistas por perfil (2026-12-03)
 *
 * Cada persona elige cómo usa el sistema: Dueño, Asistente o Contador. La vista solo decide qué
 * pestañas se muestran al entrar; NO borra ni bloquea nada: el botón «Ver todo» muestra todas las
 * pestañas cuando hacen falta, y la vista Contador muestra el sistema completo, igual que antes.
 *
 * - La vista se guarda en este equipo, por usuario y por empresa (una persona puede ser dueña de su
 *   empresa y contadora de otras).
 * - Si la persona todavía no eligió vista, se comporta como Contador (todo visible): así nadie que ya
 *   trabaja con el sistema encuentra pestañas escondidas sin haberlo pedido.
 * - Los permisos reales siguen siendo los de «Gestionar accesos» (base de datos). Esto es solo orden visual.
 * - Si este archivo falta o falla, cada módulo funciona igual que siempre.
 */
(function () {
  'use strict';
  if (window.MypecarVistas) return;

  var REF = 'byucdwgerwpoqicklycf';
  var VISTAS = {
    duenio: { nombre: 'Dueño', desc: 'Lo esencial: registrar ventas y gastos, cobrar, pagar y ver cómo va el negocio.' },
    asistente: { nombre: 'Asistente', desc: 'El trabajo diario: registrar, importar y preparar los asientos.' },
    contador: { nombre: 'Contador', desc: 'Todo el sistema: libros, estados financieros, impuestos y ajustes.' }
  };

  // Pestañas que ve cada vista en cada módulo. Lo que no está en la lista queda detrás de «Ver todo».
  var PESTANAS = {
    duenio: {
      '01': ['dashboard', 'shortcuts', 'registro', 'clientes', 'alertas'],
      '02': ['dashboard', 'shortcuts', 'registro', 'proveedores', 'alertas'],
      '03': ['dashboard', 'shortcuts', 'registro', 'cajachica', 'alertas'],
      '04': ['dashboard', 'situacion', 'resultados', 'informe'],
      '05': ['dashboard', 'ficha', 'planilla', 'boletas', 'alertas'],
      '06': ['dashboard', 'registro', 'alertas'],
      '07': ['resumendia', 'informe', 'resultados', 'situacion', 'cxc', 'cxp', 'flujocajaproy', 'puntoequilibrio', 'impuestos'],
      '08': ['informe'],
      '09': ['dashboard', 'kardex', 'reportes', 'alertas'],
      '10': ['dashboard', 'ordenes', 'reportes', 'alertas']
    },
    asistente: {
      '01': ['dashboard', 'shortcuts', 'registro', 'clientes', 'importar', 'resumen', 'alertas'],
      '02': ['dashboard', 'shortcuts', 'registro', 'proveedores', 'importar', 'resumen', 'alertas'],
      '03': ['dashboard', 'shortcuts', 'registro', 'conciliacion', 'cajachica', 'resumen', 'alertas'],
      '04': ['dashboard', 'shortcuts', 'diario', 'gastosreparados', 'mayor', 'balancecomp', 'alertas'],
      '05': ['dashboard', 'ficha', 'contratos', 'locadores', 'planilla', 'rxh', 'renta5ta', 'boletas', 'vacaciones', 'cts', 'gratificacion', 'liquidacion', 'alertas'],
      '06': ['dashboard', 'registro', 'depreciacion', 'bajas', 'alertas'],
      '07': ['diario', 'mayor', 'ventas', 'compras', 'analisis', 'cxc', 'cxp', 'detracciones', 'impuestos'],
      '08': ['importar', 'procedimientos'],
      '09': ['dashboard', 'kardex', 'importar', 'ajuste', 'reportes', 'alertas'],
      '10': ['dashboard', 'recetas', 'ordenes', 'manoobra', 'reportes', 'alertas']
    }
  };
  // Módulos que se muestran primero en la pantalla de módulos; el resto va en «Más módulos».
  var MODULOS_PRINCIPALES = {
    duenio: ['01', '02', '03', '07'],
    asistente: ['01', '02', '03', '04', '05', '09']
  };

  function leerJSON(k) { try { var v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function usuarioId() { var s = leerJSON('sb-' + REF + '-auth-token'); return (s && s.user && s.user.id) || ''; }
  function empresaId() {
    try { var raw = localStorage.getItem('mypecar_empresa_activa'); if (!raw) return ''; try { return JSON.parse(raw) || ''; } catch (e) { return raw; } } catch (e) { return ''; }
  }
  function clave() { return 'mps_vista_' + usuarioId() + '_' + empresaId(); }
  function vistaElegida() { try { var v = localStorage.getItem(clave()); return VISTAS[v] ? v : null; } catch (e) { return null; } }
  function vistaActual() { return vistaElegida() || 'contador'; }
  function elegir(v) {
    if (!VISTAS[v]) return;
    try { localStorage.setItem(clave(), v); } catch (e) {}
    try { sessionStorage.removeItem('mps_ver_todo'); } catch (e) {}
  }
  function verTodo() { try { return sessionStorage.getItem('mps_ver_todo') === '1'; } catch (e) { return false; } }
  function ponerVerTodo(si) { try { if (si) sessionStorage.setItem('mps_ver_todo', '1'); else sessionStorage.removeItem('mps_ver_todo'); } catch (e) {} }

  function moduloActual() {
    var ruta = location.pathname; try { ruta = decodeURIComponent(ruta); } catch (e) {}
    var m = /108\s*(\d\d)/.exec(ruta); return m ? m[1] : '';
  }

  function estilos() {
    if (document.getElementById('mps-vistas-css')) return;
    var st = document.createElement('style');
    st.id = 'mps-vistas-css';
    st.textContent = [
      'html:not(.mps-ver-todo) [data-mps-oculta]{display:none !important}',
      '.mps-vertodo{display:inline-flex;align-items:center;gap:6px;flex:none;white-space:nowrap;cursor:pointer;border:1px dashed rgba(255,255,255,.55);background:transparent;color:#fff;font:600 12px/1.2 inherit;padding:6px 10px;border-radius:8px;margin-left:4px}',
      '.mps-vertodo:hover{background:rgba(255,255,255,.14)}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  // ---------------------------------------------------------------- dentro de un módulo
  function aplicarEnModulo(primeraVez) {
    var mod = moduloActual(), vista = vistaActual();
    var lista = PESTANAS[vista] && PESTANAS[vista][mod];
    var botones = document.querySelectorAll('[id^="btn-tab-"]');
    if (!botones.length) return false;
    estilos();
    document.documentElement.classList.toggle('mps-ver-todo', verTodo());
    var ocultas = 0;
    for (var i = 0; i < botones.length; i++) {
      var id = botones[i].id.replace('btn-tab-', '');
      var ocultar = !!lista && lista.indexOf(id) === -1;
      if (ocultar) { botones[i].setAttribute('data-mps-oculta', '1'); ocultas++; } else botones[i].removeAttribute('data-mps-oculta');
    }
    // Grupos desplegables (04, 05, 07): si todas sus pestañas quedan ocultas, se oculta el grupo.
    var grupos = document.querySelectorAll('.mps-grupo');
    for (var g = 0; g < grupos.length; g++) {
      var hijos = grupos[g].querySelectorAll('[id^="btn-tab-"]'), visibles = 0;
      for (var h = 0; h < hijos.length; h++) if (!hijos[h].hasAttribute('data-mps-oculta')) visibles++;
      if (hijos.length && !visibles) grupos[g].setAttribute('data-mps-oculta', '1'); else grupos[g].removeAttribute('data-mps-oculta');
    }
    if (primeraVez) {
      // Llegada con ?tab= a una pestaña que la vista oculta (desde el Asistente o el tablero): se muestra todo.
      var pedida = null; try { pedida = new URLSearchParams(location.search).get('tab'); } catch (e) {}
      var bp = pedida && document.getElementById('btn-tab-' + pedida);
      if (bp && bp.hasAttribute('data-mps-oculta')) { ponerVerTodo(true); document.documentElement.classList.add('mps-ver-todo'); }
    }
    botonVerTodo(ocultas, vista);
    if (primeraVez) irAPestanaVisible();
    return true;
  }

  function botonVerTodo(ocultas, vista) {
    var b = document.getElementById('mps-vertodo');
    if (!ocultas) { if (b) b.remove(); return; }
    var nav = (document.getElementById('btn-tab-dashboard') || document.querySelector('[id^="btn-tab-"]'));
    nav = nav && (nav.closest('.mps-grupo') ? nav.closest('.mps-grupo').parentElement : nav.parentElement);
    if (!nav) return;
    if (!b) {
      b = document.createElement('button');
      b.type = 'button'; b.id = 'mps-vertodo'; b.className = 'mps-vertodo no-print';
      b.addEventListener('click', function () {
        var todo = !document.documentElement.classList.contains('mps-ver-todo');
        ponerVerTodo(todo);
        document.documentElement.classList.toggle('mps-ver-todo', todo);
        actualizarTexto();
        if (!todo) irAPestanaVisible();
      });
    }
    var volver = document.getElementById('mps-volver');
    if (volver && volver.parentElement === nav) nav.insertBefore(b, volver); else nav.appendChild(b);
    function actualizarTexto() {
      var todo = document.documentElement.classList.contains('mps-ver-todo');
      b.textContent = todo ? '− Solo vista ' + VISTAS[vista].nombre : '+ Ver todo (' + ocultas + ')';
      b.title = todo ? 'Volver a mostrar solo las pestañas de la vista ' + VISTAS[vista].nombre : 'Hay ' + ocultas + ' pestañas más para tu vista ' + VISTAS[vista].nombre + '. Puedes cambiar de vista en la pantalla de Módulos.';
    }
    actualizarTexto();
  }

  // Si la pestaña abierta quedó oculta (por ejemplo «Importar Datos» en Reportes), se abre la primera visible.
  function irAPestanaVisible() {
    if (document.documentElement.classList.contains('mps-ver-todo') || typeof window.switchTab !== 'function') return;
    var secciones = document.querySelectorAll('.tab-content'), abierta = '';
    for (var i = 0; i < secciones.length; i++) if (!secciones[i].classList.contains('hidden')) { abierta = secciones[i].id.replace(/^tab-/, ''); break; }
    var b = abierta && document.getElementById('btn-tab-' + abierta);
    if (b && !b.hasAttribute('data-mps-oculta')) return;
    var primera = document.querySelector('[id^="btn-tab-"]:not([data-mps-oculta])');
    if (primera) { try { window.switchTab(primera.id.replace('btn-tab-', '')); } catch (e) {} }
  }

  // ---------------------------------------------------------------- pantalla de módulos
  function aplicarEnModulos() {
    var grid = document.querySelector('nav.grid');
    if (!grid || !usuarioId() || !empresaId()) return;
    estilos();
    var vista = vistaActual(), principales = MODULOS_PRINCIPALES[vista];
    var mas = document.getElementById('mps-mas-modulos');
    if (mas) { while (mas.querySelector('a.mod')) grid.appendChild(mas.querySelector('a.mod')); mas.remove(); }
    // orden original por número de módulo
    Array.prototype.slice.call(grid.querySelectorAll('a.mod')).sort(function (a, b) { return numeroDe(a).localeCompare(numeroDe(b)); }).forEach(function (a) { grid.appendChild(a); });
    if (principales) {
      var resto = Array.prototype.slice.call(grid.querySelectorAll('a.mod')).filter(function (a) { return principales.indexOf(numeroDe(a)) === -1; });
      if (resto.length) {
        mas = document.createElement('details');
        mas.id = 'mps-mas-modulos';
        mas.className = 'mps-mas';
        mas.innerHTML = '<summary>Más módulos (' + resto.length + ')</summary><div class="grid"></div>';
        var g2 = mas.querySelector('.grid');
        resto.forEach(function (a) { g2.appendChild(a); });
        grid.parentNode.insertBefore(mas, grid.nextSibling);
      }
    }
    pintarSelector();
  }
  function numeroDe(a) { var m = /m(\d\d)/.exec(a.className); return m ? m[1] : '99'; }

  function pintarSelector() {
    var cont = document.getElementById('mps-vista-selector');
    if (!cont) return;
    var elegida = vistaElegida(), actual = vistaActual();
    var botones = Object.keys(VISTAS).map(function (k) {
      return '<button type="button" data-vista="' + k + '" class="mps-vista-op' + (k === actual ? ' activa' : '') + '" aria-pressed="' + (k === actual) + '">' +
        '<b>' + VISTAS[k].nombre + '</b><span>' + VISTAS[k].desc + '</span></button>';
    }).join('');
    cont.innerHTML = (elegida ? '<p class="mps-vista-tit">Tu vista: <b>' + VISTAS[actual].nombre + '</b>. Cámbiala cuando quieras; ninguna borra ni bloquea nada.</p>'
      : '<p class="mps-vista-tit"><b>¿Cómo vas a usar MYPECAR?</b> Elige tu vista y verás primero lo que usas. Siempre podrás ver todo.</p>') +
      '<div class="mps-vista-ops">' + botones + '</div>';
    cont.hidden = false;
    Array.prototype.forEach.call(cont.querySelectorAll('[data-vista]'), function (b) {
      b.addEventListener('click', function () { elegir(b.getAttribute('data-vista')); aplicarEnModulos(); });
    });
  }

  // ---------------------------------------------------------------- arranque
  function iniciar() {
    if (moduloActual()) {
      // Las pestañas se reagrupan al cargar (mypecar-login.js); se aplica la vista después y otra vez
      // por si un módulo agrega pestañas más tarde.
      // Se espera a que el módulo pase el control de acceso y cargue sus datos (antes no se toca nada).
      var intentos = 0, espera = 0, aplicada = false, margen = false;
      (function intentar() {
        if (document.documentElement.classList.contains('mps-esperando') && espera++ < 240) { setTimeout(intentar, 500); return; }
        if (!margen) { margen = true; setTimeout(intentar, 900); return; } // deja que el módulo termine de pintar
        var ok = aplicarEnModulo(!aplicada);
        if (ok) aplicada = true;
        if (++intentos < 5) setTimeout(intentar, 700);
      })();
    } else if (document.querySelector('nav.grid')) {
      aplicarEnModulos();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  window.MypecarVistas = { VISTAS: VISTAS, PESTANAS: PESTANAS, actual: vistaActual, elegida: vistaElegida, elegir: elegir, aplicar: iniciar };
})();
