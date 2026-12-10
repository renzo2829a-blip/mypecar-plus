/**
 * mypecar-mobile.js  (version 2026-12-02)
 * ---------------------------------------------------------------------------
 * Capa movil COMPARTIDA para las apps de MYPECAR PLUS.
 *
 * Que hace (solo en pantallas de 640 px o menos; en computadora NO cambia nada):
 *  - Evita que la pagina se ensanche mas que el celular (filas de botones que
 *    no bajaban de linea, cuadros con ancho fijo).
 *  - Convierte las pestañas en UNA sola fila deslizable y deja a la vista la
 *    pestaña activa (antes ocupaban unas 8 lineas de pantalla).
 *  - Campos de formulario a 16 px (el iPhone ya no hace zoom al tocarlos) y
 *    botones/listas con altura comoda para el dedo.
 *  - Tablas: se deslizan de lado dentro de su tarjeta, con una sombra que
 *    avisa que hay mas columnas.
 *  - (2026-12-02) En Ventas, Compras y Caja y Bancos: las listas se ven como TARJETAS (sin deslizar de lado),
 *    los números del Panel en 2 columnas, "Registrar" como 2.ª pestaña, herramientas (exportar/conciliar)
 *    plegadas, y los avisos (prueba gratuita, datos de ejemplo) en una franja delgada que no tapa nada.
 *
 * Como instalarlo: copiar este archivo junto a mypecar-sync.js y
 * mypecar-login.js (mismo nombre exacto) y agregar UNA linea en cada app,
 * debajo de la de mypecar-login.js:
 *     <script src="mypecar-mobile.js"></script>
 *
 * No toca datos, ni calculos, ni la sincronizacion. Si el archivo falta, la
 * app funciona igual que antes.
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';
  if (window.__mypecarMobileLoaded) return;
  window.__mypecarMobileLoaded = true;

  var MQ = '(max-width: 640px), (max-height: 500px) and (max-width: 960px) and (pointer: coarse)';

  var CSS = [
    '#mpm-nav, #mpm-hoja, #mpm-hoja-fondo, #mpm-accion, .mpm-av-toggle { display: none; }',
    '@media ' + MQ + ' {',

    /* 1. Nada debe ensanchar la pagina mas que la pantalla */
    '  html { max-width: 100% !important; overflow-x: hidden !important; }',
    /* clip (y no hidden) para que el body NO se vuelva un contenedor de scroll y el encabezado pueda quedar fijo arriba */
    '  body { max-width: 100% !important; overflow-x: clip !important; }',
    '  .flex:has(> button):not(.mpm-tabs), .flex:has(> a.btn):not(.mpm-tabs), .flex:has(> label > input[type=file]):not(.mpm-tabs) { flex-wrap: wrap !important; }',
    '  .flex:has(> button) > button { max-width: 100%; }',
    '  img, canvas, svg { max-width: 100%; }',

    /* 2. Pestañas: una sola fila deslizable */
    '  .mpm-tabs { display: flex !important; flex-wrap: nowrap !important; overflow-x: auto !important;',
    '    -webkit-overflow-scrolling: touch; scrollbar-width: none; gap: 4px !important; padding-bottom: 6px !important; }',
    '  .mpm-tabs::-webkit-scrollbar { display: none; }',
    '  .mpm-tabs > * { flex: 0 0 auto !important; white-space: nowrap !important; }',

    /* 3. Formularios comodos para el dedo (16 px evita el zoom de iOS) */
    '  input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not(table *):not(header *),',
    '  select:not(table *):not(header *), textarea:not(table *) { font-size: 16px !important; min-height: 42px; }',
    '  button:not(table *):not(.mpm-tabs *):not(header *) { min-height: 40px; }',
    '  table button, table select, table input:not([type=checkbox]):not([type=radio]) { min-height: 32px; min-width: 32px; }',

    /* 4. Tablas: deslizar de lado con aviso visual */
    '  .mpm-scroll { overflow-x: auto !important; -webkit-overflow-scrolling: touch; }',
    '  .mpm-scroll.mpm-r { box-shadow: inset -16px 0 12px -12px rgba(15,23,42,.35); }',
    '  .mpm-scroll.mpm-l { box-shadow: inset 16px 0 12px -12px rgba(15,23,42,.35); }',
    '  .mpm-scroll.mpm-l.mpm-r { box-shadow: inset 16px 0 12px -12px rgba(15,23,42,.35), inset -16px 0 12px -12px rgba(15,23,42,.35); }',

    /* 4b. (2026-11-24) Encabezado compacto: antes ocupaba casi un cuarto de la pantalla */
    '  header > div { padding-top: 8px !important; padding-bottom: 6px !important; gap: 8px !important; }',
    '  header #header-logo-circulo { width: 40px !important; height: 40px !important; padding: 4px !important; }',
    '  header h1 { font-size: 1.05rem !important; line-height: 1.2 !important; }',
    '  header h1 + p { display: -webkit-box !important; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }',
    /* 4a. (2026-11-25) El menú de pestañas en una sola fila NO debe ensanchar el encabezado: todos los contenedores pueden encogerse */
    '  header, header > div, header > div > div, header > div > div > div { min-width: 0 !important; max-width: 100% !important; }',
    '  header .mpm-tabs { width: 100% !important; max-width: 100% !important; min-width: 0 !important; }',
    '  header .no-print.flex:not(.mpm-tabs) { flex-wrap: wrap !important; gap: 6px !important; }',
    '  header .no-print.flex > div { padding: 3px 8px !important; }',
    '  header select { min-height: 34px; font-size: 14px !important; }',
    /* 4b-bis. (2026-11-25) ENCABEZADO IGUAL EN LOS 9 MÓDULOS: fila 1 = logo + título a la izquierda; debajo, recuadros del mismo tamaño en 2 columnas (Sede, RUC, Periodo, Nube); luego las pestañas. */
    '  header { position: static !important; }',
    /* (2026-12-03) Encabezado que se recoge solo: al bajar, la parte de arriba (logo, recuadros) sale de la pantalla y queda fija la franja de pestañas; al volver arriba reaparece completo */
    '  header.mpm-sticky { position: sticky !important; top: 0 !important; z-index: 40 !important; }',
    /* (2026-12-10) Al bajar el encabezado se achica: quedan el logo chico y el título; al subir vuelve completo */
    '  html { overflow-anchor: none; }',
    '  .mpm-sintabs { display: none !important; }',
    '  #mpm-hoja button.mpm-salir { border-color: #fecaca; background: #fef2f2; color: #991b1b; }',
    '  #mpm-hoja button.mpm-salir i { color: #b91c1c; }',
    '  header.mpm-comp .mps-derecha, header.mpm-comp h1 + p, header.mpm-comp .mps-chip { display: none !important; }',
    '  header.mpm-comp #header-logo-circulo { width: 28px !important; height: 28px !important; padding: 2px !important; }',
    '  header.mpm-comp h1 { font-size: .95rem !important; }',
    '  header.mpm-comp > div { padding-top: 4px !important; padding-bottom: 4px !important; }',
    '  body.mpm-conav header.mpm-comp .mpm-tabs { display: none !important; }',
    '  header .max-w-7xl > div:first-child, header > div > div:first-child { align-self: flex-start !important; width: 100% !important; justify-content: flex-start !important; text-align: left !important; }',
    '  header #header-logo-circulo { flex: none !important; }',
    '  header img:not(#header-logo-cliente), header svg:not(#header-logo-generico):not(i svg) { display: none !important; }',
    '  header #header-logo-circulo img, header #header-logo-circulo svg { display: block !important; }',
    '  header #header-logo-cliente.hidden { display: none !important; }',
    '  header h1 { text-align: left !important; justify-content: flex-start !important; }',
    '  header h1 > span, header h1 ~ p { display: none !important; }',
    '  header .mps-derecha { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 6px !important; width: 100% !important; margin: 0 !important; align-items: stretch !important; }',
    '  header .mps-derecha > * { box-sizing: border-box !important; min-width: 0 !important; width: auto !important; max-width: none !important; margin: 0 !important; min-height: 46px !important; padding: 5px 10px !important; border-radius: 10px !important; border: 1px solid rgba(255,255,255,.28) !important; background: rgba(0,0,0,.22) !important; display: flex !important; flex-direction: column !important; justify-content: center !important; align-items: flex-start !important; text-align: left !important; overflow: hidden; }',
    '  header .mps-derecha > * small, header .mps-derecha > * > p:first-child { font-size: 9px !important; line-height: 1.1 !important; letter-spacing: .04em; text-transform: uppercase; opacity: .85; margin: 0 !important; }',
    '  header .mps-derecha > * b, header .mps-derecha > * > p + *, header .mps-derecha > * select { font-size: 13px !important; line-height: 1.25 !important; font-weight: 700 !important; }',
    '  header .mps-derecha select { background: transparent !important; border: 0 !important; padding: 0 !important; min-height: 0 !important; width: 100% !important; color: #fde047; }',
    '  header .mps-derecha > select { padding: 0 10px !important; min-height: 46px !important; color: #fde047 !important; background: rgba(0,0,0,.22) !important; border: 1px solid rgba(255,255,255,.28) !important; border-radius: 10px !important; }',
    '  header .mps-derecha > [id^="badge-"] { display: none !important; }',
    /* 4c. Campos de filtro con ancho fijo: que usen todo el ancho disponible */
    '  .mpm-ancho, div:has(> .mpm-ancho) { width: 100% !important; max-width: 100% !important; }',
    /* 4d. Enlaces sueltos (pie de página): zona de toque más grande */
    '  footer a { display: inline-block; padding: 8px 4px; }',

    /* 5. Aviso flotante de la nube: que no tape los botones de abajo */
    '  #mypecar-badge, .mypecar-badge { max-width: 70vw; }',
    /* 6. (2026-12-02) Avisos en una franja delgada, dentro del flujo (antes quedaban fijos y tapaban títulos y filas) */
    '  .mps-aviso-lic { position: static !important; transform: none !important; width: auto !important; max-width: none !important; margin: 0 !important; border-radius: 0 !important; border-width: 0 0 1px 0 !important; padding: 6px 12px !important; font-size: 12px !important; line-height: 1.3 !important; box-shadow: none !important; display: flex !important; justify-content: space-between !important; align-items: center !important; gap: 8px !important; }',
    '  .mps-aviso-lic .mps-acc { display: inline-block; background: #047857; color: #fff !important; border-radius: 8px; padding: 6px 10px; font-weight: 700; text-decoration: none !important; margin-left: 6px; }',
    '  #mpdemo-aviso { position: static !important; padding: 6px 12px !important; flex-wrap: nowrap !important; gap: 8px !important; justify-content: space-between !important; text-align: left !important; }',
    '  #mpdemo-aviso > span { font-size: 0 !important; flex: 1 1 auto; min-width: 0; }',
    "  #mpdemo-aviso > span::before { content: '🎓 Datos de ejemplo'; font: 700 12px/1.3 system-ui, sans-serif; }",
    '  #mpdemo-aviso > button { flex: none; font-size: 0 !important; padding: 7px 12px !important; min-height: 36px; }',
    "  #mpdemo-aviso > button::before { content: 'Quitar ejemplos'; font: 700 12px system-ui, sans-serif; }",
    /* zona segura: los botones flotantes (Asistente, gráfico) ya no tapan el pie de página */
    '  body { padding-bottom: 80px !important; }',
    '  footer { font-size: 11px !important; }',
    /* casillas y botones de verificación con tamaño táctil */
    '  input[type=checkbox]:not(table *), input[type=radio]:not(table *) { width: 22px; height: 22px; flex: none; }',
    /* Panel: cifras en 2 columnas compactas */
    '  .mpm-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 8px !important; }',
    '  .mpm-kpis > * { padding: 10px 12px !important; min-width: 0; }',
    '  .mpm-kpis > :last-child:nth-child(odd) { grid-column: 1 / -1; }',
    '  .mpm-kpis [class*="text-2xl"], .mpm-kpis [class*="text-3xl"], .mpm-kpis [class*="text-xl"] { font-size: 1.15rem !important; line-height: 1.3 !important; word-break: break-word; }',
    '  .mpm-kpis [class*="text-xs"], .mpm-kpis [class*="text-[10px]"] { font-size: 10px !important; }',
    /* Ventas, Compras y Caja: acción principal a mano y atajos compactos */
    '  .mpm-aud #btn-tab-dashboard { order: -3; }',
    '  .mpm-aud #btn-tab-shortcuts { order: -2; box-shadow: inset 0 0 0 1px rgba(255,255,255,.6); font-weight: 800 !important; }',
    '  .mpm-aud #tab-shortcuts .grid.grid-cols-1.gap-2 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }',
    '  .mpm-aud #tab-shortcuts .grid.grid-cols-1.gap-2 > div { grid-column: 1 / -1; }',
    '  .mpm-aud #tab-shortcuts .grid.grid-cols-1.gap-2 > button { min-height: 48px; }',
    '  .mpm-ocultar-m { display: none !important; }',
    /* Herramientas (exportar, imprimir, conciliar): plegadas */
    '  .mpm-herr-toggle { display: flex !important; width: 100%; align-items: center; justify-content: center; gap: 6px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; font-weight: 700; font-size: 13px; border-radius: 10px; padding: 10px; min-height: 44px; }',
    '  .mpm-aud #tab-registro:not(.mpm-herr-on) .mpm-herr, .mpm-aud #tab-diario:not(.mpm-herr-on) .mpm-herr { display: none !important; }',
    /* Listas como tarjetas: nombre y monto arriba, detalles debajo, acciones al final */
    '  table.mpm-cards, table.mpm-cards tbody, table.mpm-cards tfoot, table.mpm-cards tr, table.mpm-cards td, table.mpm-cards th { display: block !important; width: 100% !important; min-width: 0 !important; box-sizing: border-box; }',
    '  table.mpm-cards { border: 0 !important; background: transparent !important; }',
    '  table.mpm-cards thead { display: none !important; }',
    '  table.mpm-cards td { border: 0 !important; padding: 0 !important; text-align: left !important; font-size: 12px; color: #475569; background: transparent !important; }',
    '  table.mpm-cards tbody tr.mpm-card { display: flex !important; flex-wrap: wrap; align-items: baseline; gap: 3px 10px; border: 1px solid #e2e8f0 !important; border-radius: 12px; padding: 10px 12px; margin: 8px 0; background: #fff !important; }',
    '  table.mpm-cards td[data-r=prim] { order: 1; flex: 1 1 calc(100% - 118px); width: auto !important; font-weight: 700; font-size: 14px; color: #0f172a; font-family: inherit; line-height: 1.3; }',
    '  table.mpm-cards td[data-r=monto] { order: 2; flex: 0 0 auto; width: auto !important; text-align: right !important; font-weight: 800; font-size: 15px; color: #1e1b4b; white-space: nowrap; }',
    '  table.mpm-cards td[data-r=sec] { order: 3; flex: 0 0 auto; width: auto !important; }',
    '  table.mpm-cards td[data-r=concepto] { order: 4; flex: 1 1 100%; display: -webkit-box !important; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }',
    '  table.mpm-cards td[data-r=linea] { order: 5; flex: 0 0 auto; width: auto !important; font-size: 12px; }',
    "  table.mpm-cards td[data-r=linea]::before { content: attr(data-l) ' '; color: #64748b; }",
    '  table.mpm-cards td:empty, table.mpm-cards td[data-r=oculto] { display: none !important; }',
    '  table.mpm-cards td[data-r=acc] { order: 6; flex: 1 1 100%; display: flex !important; justify-content: flex-end; gap: 12px; border-top: 1px dashed #e2e8f0 !important; padding-top: 6px !important; margin-top: 4px; }',
    '  table.mpm-cards td[data-r=acc] button, table.mpm-cards td[data-r=acc] a { min-width: 44px !important; min-height: 44px !important; display: inline-flex; align-items: center; justify-content: center; }',
    '  table.mpm-cards tbody tr.mpm-cont { display: flex !important; flex-wrap: wrap; gap: 3px 10px; background: #f8fafc !important; border: 1px solid #e2e8f0 !important; border-top: 0 !important; border-radius: 0 0 12px 12px; padding: 6px 12px; margin: 0 0 8px; }',
    '  table.mpm-cards tbody tr.mpm-card:has(+ tr.mpm-cont) { margin-bottom: 0; border-radius: 12px 12px 0 0; }',
    '  table.mpm-cards tbody tr.mpm-cont:has(+ tr.mpm-cont) { margin-bottom: 0; border-radius: 0; }',
    '  table.mpm-cards tfoot tr { display: flex !important; flex-wrap: wrap; gap: 4px 14px; padding: 10px 12px; background: #eef2ff !important; border-radius: 12px; margin: 8px 0; }',
    "  table.mpm-cards tfoot td[data-l]::before { content: attr(data-l) ': '; font-size: 10px; color: #64748b; font-weight: 600; }",
    '  table.mpm-cards tfoot td, table.mpm-cards tfoot th { width: auto !important; font-weight: 800; color: #1e1b4b; font-size: 13px; padding: 0 !important; }',
    '  .mpm-scroll:has(> table.mpm-cards) { overflow-x: visible !important; box-shadow: none !important; }',
    /* 7. (2026-12-02b) Formularios que se adaptan al ancho: 1, 2 o más columnas según quepan (320 px a 640 px) */
    '  .mpm-aud form .grid.grid-cols-2, .mpm-aud form .grid.grid-cols-3, .mpm-aud form .grid.grid-cols-4 { grid-template-columns: repeat(auto-fit, minmax(min(100%, 138px), 1fr)) !important; align-items: end; }',
    '  .mpm-aud form label { line-height: 1.25; }',
    '  .mpm-aud form .grid.grid-cols-3:has(#suma-debe) { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }',
    '  table.mpm-cards td[data-r=acc] { padding-top: 2px !important; }',
    /* 8. Barra inferior: lo diario a un toque del pulgar */
    '  #mpm-nav { display: flex !important; position: fixed; left: 0; right: 0; bottom: 0; z-index: 9000; background: #fff; border-top: 1px solid #e2e8f0; box-shadow: 0 -4px 14px rgba(15,23,42,.08); padding: 4px 4px calc(4px + env(safe-area-inset-bottom)); gap: 2px; }',
    '  #mpm-nav button { flex: 1 1 0; min-width: 0; min-height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; background: transparent; border: 0; border-radius: 12px; color: #64748b; font: 700 10.5px/1.1 system-ui, sans-serif; padding: 4px 2px; }',
    '  #mpm-nav button i { font-size: 18px; }',
    '  #mpm-nav button span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '  #mpm-nav button[aria-current=page] { color: #047857; background: #ecfdf5; }',
    '  #mpm-nav button.mpm-nav-mas { color: #334155; }',
    /* (2026-12-10) Solo la sección donde estás queda sombreada; «Registrar» ya no está siempre resaltado */
    '  #mpm-nav button.mpm-nav-reg i { color: #059669; }',
    '  #mpdemo-ajustes[data-modo=quitar] > button { display: none !important; }',
    '  #mpa-btn { bottom: calc(96px + env(safe-area-inset-bottom)) !important; left: auto !important; right: 0 !important; width: 28px !important; height: auto !important; padding: 12px 0 !important; border-radius: 12px 0 0 12px !important; font-size: 12px !important; letter-spacing: .04em; writing-mode: vertical-rl; display: flex !important; align-items: center; justify-content: center; gap: 4px; box-shadow: -2px 2px 8px rgba(0,0,0,.25) !important; }',
    '  #mpa-btn span { display: none !important; }',
    '  #mpa-panel { bottom: calc(126px + env(safe-area-inset-bottom)) !important; }',
    '  .mpm-aud body, body.mpm-conav { padding-bottom: calc(150px + env(safe-area-inset-bottom)) !important; }',
    '  #mpm-hoja-fondo { position: fixed; inset: 0 0 calc(60px + env(safe-area-inset-bottom)) 0; z-index: 9400; background: rgba(15,23,42,.45); }',
    '  #mpm-hoja { position: fixed; left: 0; right: 0; bottom: calc(60px + env(safe-area-inset-bottom)); z-index: 9401; background: #fff; border-radius: 18px 18px 0 0; padding: 10px 12px 8px; max-height: calc(100vh - 150px); overflow-y: auto; box-shadow: 0 -8px 30px rgba(15,23,42,.3); }',
    '  #mpm-hoja.mpm-abierta, #mpm-hoja-fondo.mpm-abierta { display: block !important; }',
    '  #mpm-hoja h3 { font: 800 14px system-ui, sans-serif; color: #0f172a; margin: 2px 4px 8px; }',
    '  #mpm-hoja button, #mpm-hoja a.mpm-modulos { display: flex; text-decoration: none; align-items: center; gap: 10px; width: 100%; min-height: 48px; text-align: left; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 8px 12px; margin-bottom: 6px; font: 600 14px system-ui, sans-serif; color: #0f172a; }',
    '  #mpm-hoja a.mpm-modulos { border-color: #059669 !important; background: #ecfdf5 !important; }',
    '  #mpm-hoja button i, #mpm-hoja a i { width: 22px; text-align: center; color: #059669; }',
    '  #mpm-hoja button[aria-current=page] { border-color: #059669; background: #ecfdf5; }',
    /* 9. Maestros (Clientes / Proveedores): primero la lista; el formulario se abre con «+ Nuevo» */
    '  .mpm-form-plegado:not(.mpm-abierto) { display: none !important; }',
    '  .mpm-nuevo { display: flex !important; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 48px; background: #059669; color: #fff; border: 0; border-radius: 12px; font: 800 14px system-ui, sans-serif; box-shadow: 0 2px 8px rgba(5,150,105,.35); }',
    '  .mpm-tec-toggle { display: inline-flex !important; align-items: center; gap: 6px; min-height: 40px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; font: 700 12px system-ui, sans-serif; border-radius: 10px; padding: 6px 10px; }',
    '  .mpm-tec:not(.mpm-tec-on) { display: none !important; }',
    /* 10. Asiento Resumen en tarjetas: sin rojo/verde engañosos y sin ceros */
    '  table.mpm-cards td[data-r=cuenta] { order: 3; flex: 0 0 auto; width: auto !important; font-weight: 700; color: #334155; }',
    '  table.mpm-cards td[data-r=den] { order: 1; flex: 1 1 100%; width: auto !important; font-weight: 700; font-size: 14px; color: #0f172a; font-family: inherit; }',
    '  table.mpm-cards td[data-r=dh] { order: 2; flex: 0 0 auto; width: auto !important; font-weight: 800; font-size: 13px; color: #1e1b4b !important; }',
    "  table.mpm-cards td[data-r=dh]::before { content: attr(data-l) ' '; color: #64748b; font-weight: 600; font-size: 11px; }",
    /* 11. Gráfico sin datos: mensaje en vez de un cuadro en blanco */
    '  .mpm-vacio { display: flex; align-items: center; justify-content: center; text-align: center; color: #64748b; font: 600 13px/1.4 system-ui, sans-serif; padding: 24px 12px; min-height: 120px; }',
    '  .mpm-grafico-vacio { height: auto !important; }',
    '  .mpm-grafico-vacio > canvas { display: none !important; }',
    /* 15. (2026-12-02c) Barra de acción del formulario: total y «Registrar» siempre a la vista */
    '  #mpm-accion.mpm-on { display: flex !important; position: fixed; left: 8px; right: 8px; bottom: calc(64px + env(safe-area-inset-bottom)); z-index: 8999; align-items: center; justify-content: space-between; gap: 10px; background: #fff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 6px 8px 6px 14px; box-shadow: 0 6px 20px rgba(15,23,42,.18); }',
    '  #mpm-accion .mpm-ac-lab { font: 700 10px/1.1 system-ui, sans-serif; color: #64748b; text-transform: uppercase; display: block; }',
    '  #mpm-accion .mpm-ac-val { font: 800 17px/1.2 ui-monospace, monospace; color: #1e1b4b; }',
    '  #mpm-accion button { min-height: 44px; padding: 0 18px; background: #059669; color: #fff; border: 0; border-radius: 10px; font: 800 14px system-ui, sans-serif; }',
    '  body.mpm-conbarra #mpa-btn { bottom: calc(128px + env(safe-area-inset-bottom)) !important; }',
    '  body.mpm-conbarra #mpa-panel { bottom: calc(184px + env(safe-area-inset-bottom)) !important; }',
    '  .mpm-aud #btn-guardar-movimiento, .mpm-aud #form-movimiento button[type=submit] { background: #059669 !important; }',
    /* cuenta contable y otras opciones avanzadas plegadas */
    '  .mpm-av-toggle { display: flex !important; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 46px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 12px; color: #334155; font: 600 13px system-ui, sans-serif; text-align: left; }',
    '  .mpm-av:not(.mpm-av-on) { display: none !important; }',
    /* Ajustes en acordeones */
    '  .mpm-acc > .mpm-acc-cab { cursor: pointer; display: flex !important; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; margin-bottom: 0 !important; }',
    "  .mpm-acc > .mpm-acc-cab::after { content: '▾'; color: #64748b; font-size: 16px; flex: none; }",
    "  .mpm-acc.mpm-acc-on > .mpm-acc-cab::after { content: '▴'; }",
    '  .mpm-acc:not(.mpm-acc-on) > *:not(.mpm-acc-cab) { display: none !important; }',
    '  .mpm-acc.mpm-acc-on > .mpm-acc-cab { margin-bottom: 12px !important; }',
    /* otros detalles */
    '  input[type=file]::file-selector-button { background: #059669; color: #fff; border: 0; border-radius: 10px; padding: 10px 14px; font-weight: 700; margin-right: 10px; }',
    "  .mpm-aud button[onclick*='verificarRucEnSunat']::after { content: ' Consultar en SUNAT'; font-size: 12px; font-weight: 700; margin-left: 6px; }",
    /* Libro Diario: líneas del asiento, control de cierre y textos largos */
    '  .mpm-aud #lineas-container .grid.grid-cols-12 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 6px !important; padding: 8px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; align-items: end; }',
    '  .mpm-aud #lineas-container .grid.grid-cols-12 > div { grid-column: auto !important; min-width: 0; }',
    '  .mpm-aud #lineas-container .grid.grid-cols-12 > div:nth-child(1) { grid-column: 1 / -1 !important; }',
    '  .mpm-aud #lineas-container .grid.grid-cols-12 > div:nth-child(5) { grid-column: 1 / -1 !important; justify-self: end; }',
    "  .mpm-aud #lineas-container .grid.grid-cols-12 > div[data-l]::before { content: attr(data-l); display: block; font: 700 10px system-ui, sans-serif; color: #64748b; text-transform: uppercase; margin-bottom: 2px; }",
    '  .mpm-aud #cierre-libros-lista { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 6px !important; }',
    '  .mpm-aud #cierre-libros-lista > * { padding: 8px 10px !important; flex-wrap: wrap; gap: 6px !important; }',
    /* Personal: datos con etiqueta dentro de cada tarjeta */
    '  table.mpm-cards td[data-r=dato] { order: 4; flex: 1 1 calc(50% - 10px); width: auto !important; min-width: 0; font-size: 13px; color: #0f172a; }',
    "  table.mpm-cards td[data-r=dato]::before { content: attr(data-l); display: block; font: 700 9.5px/1.2 system-ui, sans-serif; color: #64748b; text-transform: uppercase; margin-bottom: 1px; }",
    '  table.mpm-cards td[data-r=dato] input, table.mpm-cards td[data-r=dato] select { width: 100% !important; }',
    '  header #periodo-selector { min-height: 46px !important; height: 46px !important; padding: 0 10px !important; font-size: 13px !important; font-weight: 700 !important; color: #fde047 !important; }',
    '  .mpm-aud #tab-rxh .flex.justify-between { flex-wrap: wrap; gap: 4px; }',
    '  .mpm-pers section .flex.gap-2, .mpm-pers section .flex.gap-3, .mpm-pers section .flex.items-center { flex-wrap: wrap; }',
    '  .mpm-pers select, .mpm-pers input[type=text] { max-width: 100%; }',
    /* encabezado un poco más bajo */
    '  header .mps-derecha > * { min-height: 40px !important; padding: 3px 10px !important; }',
    '  header .mps-derecha > select { min-height: 40px !important; }',
    '}',
    /* 12. Pantallas angostas (320 a 360 px): todo un poco más compacto */
    '@media (max-width: 360px) {',
    '  .mpm-kpis [class*="text-2xl"], .mpm-kpis [class*="text-3xl"], .mpm-kpis [class*="text-xl"] { font-size: 1.02rem !important; }',
    '  table.mpm-cards tbody tr.mpm-card { padding: 8px 10px; }',
    '  table.mpm-cards td[data-r=prim] { font-size: 13px; flex-basis: calc(100% - 100px); }',
    '  table.mpm-cards td[data-r=monto] { font-size: 14px; }',
    '  #mpm-nav button { font-size: 9.5px; }',
    '  #mpm-nav button i { font-size: 16px; }',
    '  .mpm-aud #btn-tab-shortcuts, .mpm-tabs > * { font-size: 13px !important; }',
    '}',
    /* 13. Celular de lado (poca altura): sin barra inferior ni márgenes grandes */
    '@media (max-height: 500px) and (max-width: 960px) and (pointer: coarse) {',
    '  #mpm-nav { display: none !important; }',
    '  .mpm-sintabs { display: flex !important; }',
    '  .mpm-aud body, body.mpm-conav, body { padding-bottom: 24px !important; }',
    '  #mpa-btn { bottom: 10px !important; }',
    '  header .mps-derecha { grid-template-columns: repeat(4, 1fr) !important; }',
    '  .mpm-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; }',
    '}',
    /* 14. Celulares grandes y plegables (520 a 640 px): las tarjetas de cifras en 3 columnas */
    '@media (min-width: 520px) and (max-width: 640px) {',
    '  .mpm-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }',
    '}'
  ].join('\n');

  function inject() {
    if (document.getElementById('mypecar-mobile-css')) return;
    var st = document.createElement('style');
    st.id = 'mypecar-mobile-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // Campos de filtro con ancho fijo de Tailwind (w-40 … w-64): en celular ocupan todo el ancho.
  function marcarCamposAnchos() {
    var cs = document.querySelectorAll('input.w-40, input.w-44, input.w-48, input.w-52, input.w-56, input.w-60, input.w-64');
    for (var i = 0; i < cs.length; i++) cs[i].classList.add('mpm-ancho');
  }

  // (2026-11-24) Accesibilidad (en todas las pantallas): botones que son solo un ícono reciben nombre (tooltip y
  // lector de pantalla), y los campos sin etiqueta toman el texto que tienen al lado. No cambia nada visual.
  var NOMBRE_ICONO = [
    ['fa-pen', 'Editar'], ['fa-pencil', 'Editar'], ['fa-trash', 'Eliminar'], ['fa-xmark', 'Cerrar'], ['fa-times', 'Cerrar'],
    ['fa-whatsapp', 'Enviar por WhatsApp'], ['fa-envelope', 'Enviar por correo'], ['fa-eye', 'Ver'], ['fa-print', 'Imprimir'],
    ['fa-download', 'Descargar'], ['fa-upload', 'Subir'], ['fa-paper-plane', 'Enviar'], ['fa-copy', 'Copiar'], ['fa-plus', 'Agregar'],
    ['fa-check', 'Confirmar'], ['fa-rotate', 'Actualizar'], ['fa-arrows-rotate', 'Actualizar'], ['fa-magnifying-glass', 'Buscar'],
    ['fa-search', 'Buscar'], ['fa-circle-info', 'Información'], ['fa-gear', 'Ajustes'], ['fa-file-pdf', 'Descargar PDF'],
    ['fa-file-excel', 'Descargar Excel'], ['fa-rotate-left', 'Restaurar'], ['fa-ban', 'Anular'], ['fa-money-bill', 'Registrar cobro']
  ];
  function nombrarControles() {
    var bs = document.querySelectorAll('button:not([aria-label]), a[onclick]:not([aria-label])');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if ((b.textContent || '').trim() || b.getAttribute('title')) continue;
      var ic = b.querySelector('i[class*="fa-"]'); if (!ic) continue;
      for (var k = 0; k < NOMBRE_ICONO.length; k++) {
        if (ic.classList.contains(NOMBRE_ICONO[k][0])) { b.setAttribute('aria-label', NOMBRE_ICONO[k][1]); b.setAttribute('title', NOMBRE_ICONO[k][1]); break; }
      }
    }
    var cs = document.querySelectorAll('input:not([type=hidden]):not([type=file]):not([aria-label]), select:not([aria-label]), textarea:not([aria-label])');
    for (var j = 0; j < cs.length; j++) {
      var c = cs[j];
      if (c.getAttribute('title') || c.closest('label') || (c.id && document.querySelector('label[for="' + c.id.replace(/"/g, '') + '"]'))) continue;
      var t = '', prev = c.previousElementSibling;
      if (prev && /^(LABEL|P|SPAN|DIV|H\d)$/.test(prev.tagName)) t = prev.textContent;
      if (!t && c.parentElement) { var lab = c.parentElement.querySelector(':scope > label, :scope > p, :scope > span'); if (lab && lab !== c) t = lab.textContent; }
      if (!t) { // dentro de una tabla: el encabezado de su columna
        var td = c.closest('td');
        if (td && td.parentElement) {
          var tabla = td.closest('table'), col = Array.prototype.indexOf.call(td.parentElement.children, td);
          var ths = tabla ? tabla.querySelectorAll('thead tr:last-child th') : [];
          if (ths[col]) t = ths[col].textContent;
        }
      }
      if (!t && c.previousElementSibling == null && c.parentElement && c.parentElement.previousElementSibling) {
        var pe = c.parentElement.previousElementSibling; if (/^(LABEL|P|SPAN|H\d)$/.test(pe.tagName)) t = pe.textContent;
      }
      if (!t && c.placeholder) t = c.placeholder;
      if (!t && c.id) { var ID = [['periodo', 'Periodo'], ['anio', 'Año'], ['semestre', 'Semestre'], ['mes', 'Mes'], ['filtro', 'Filtrar'], ['categoria', 'Categoría'], ['valor', 'Valor'], ['cuenta', 'Cuenta']];
        for (var q = 0; q < ID.length; q++) if (c.id.toLowerCase().indexOf(ID[q][0]) !== -1) { t = ID[q][1]; break; } }
      t = (t || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (t) c.setAttribute('aria-label', t);
    }
  }

  function marcarRecuadros() {
    var sync = document.getElementById('sync-status-cont');
    var c = sync && sync.parentElement;
    if (c && !c.classList.contains('mps-derecha') && c.closest('header')) c.classList.add('mps-derecha');
  }
  function marcarPestañas() {
    var btn = document.querySelector('[id^="btn-tab-"]');
    if (!btn) return;
    var bar = btn.parentElement;
    if (bar && !bar.classList.contains('mpm-tabs')) bar.classList.add('mpm-tabs');
  }

  function actualizarSombras(c) {
    var max = c.scrollWidth - c.clientWidth;
    c.classList.toggle('mpm-l', max > 2 && c.scrollLeft > 2);
    c.classList.toggle('mpm-r', max > 2 && c.scrollLeft < max - 2);
  }

  function marcarTablas() {
    var ts = document.querySelectorAll('table');
    for (var i = 0; i < ts.length; i++) {
      var p = ts[i].parentElement;
      if (!p || p === document.body) continue;
      if (!p.classList.contains('mpm-scroll')) {
        p.classList.add('mpm-scroll');
        p.addEventListener('scroll', (function (c) { return function () { actualizarSombras(c); }; })(p), { passive: true });
      }
      actualizarSombras(p);
    }
  }


  // ---------------------------------------------------------------------
  // (2026-12-02) Ventas, Compras y Caja y Bancos: listas en tarjetas, cifras en 2 columnas, herramientas plegadas
  // Todo lo visual está dentro de @media (max-width: 640px); aquí solo se ponen marcas (clases/atributos) que en
  // computadora no cambian nada.
  // ---------------------------------------------------------------------
  var AUD = /Ventas|Compras|Caja y Bancos|Libro Diario|Personal/i.test(document.title || '');
  var ES_PERSONAL = /^Personal/i.test(document.title || '');
  if (ES_PERSONAL) document.documentElement.classList.add('mpm-pers');
  if (AUD) document.documentElement.classList.add('mpm-aud');

  var LISTAS = [
    /^correlativo\|fecha\|comprobante\|/,
    /^(doc\.|ruc)\|(cliente|proveedor)\|n° comprobantes\|monto total/,
    /^cuo\|f\. emisión\|comprobante\|/,
    /^fecha de cobro\|comprobante cobrado\|/,
    /^ruc\|razón social\|(nombre comercial\||cuenta default\|acciones)/,
    /^fecha\|tipo\|concepto\|cuenta\|monto/,
    /^n°\|fecha\|tipo\|categoría\|concepto\|cuenta\|cc\|debe\|haber/,
    /^cuenta\|denominación\|(debe|total debe|sumas debe)\|/,
    /^n° asiento\|fecha\|glosa\|origen\|importe/,
    /^n° asiento\|fecha\|glosa \/ cuenta\|cc\|debe\|haber\|origen\|acciones/,
    /^periodo\|módulo\|asiento\|total s\/\|estado/,
    /^n°\|fecha\|concepto\|beneficiario\|documento\|motivo del reparo\|cta\. pago\|monto s\//
  ];
  function rolDeColumna(th, conPersona) {
    var t = (th || '').trim().toLowerCase();
    if (!t || /^acciones/.test(t)) return 'acc';
    if (/^(cliente|proveedor|razón social|glosa|asiento)$/.test(t)) return 'prim';
    if (/^(total|monto|monto total|importe|total s\/|monto s\/)$/.test(t)) return 'monto';
    if (t === 'concepto') return conPersona ? 'concepto' : 'prim';
    if (/^(debe|haber)$/.test(t)) return 'linea';
    if (/^(cuo|correlativo|pv|n°|cc|base|igv|no gravado|cuenta|referencia|pagó|nombre comercial|categoría|cuenta default|último periodo|estado sunat)/.test(t)) return t === 'categoría' && !conPersona ? 'sec' : 'oculto';
    return 'sec';
  }
  function marcarListasEnTarjetas() {
    if (!AUD) return;
    var ts = document.querySelectorAll('table');
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i], fila = t.querySelector('thead tr:last-child');
      if (!fila) continue;
      var ths = fila.children, nombres = [];
      for (var k = 0; k < ths.length; k++) nombres.push((ths[k].textContent || '').trim().toLowerCase());
      var sig = nombres.join('|'), ok = false;
      for (var q = 0; q < LISTAS.length; q++) if (LISTAS[q].test(sig)) { ok = true; break; }
      if (!ok) continue;
      t.classList.add('mpm-cards');
      var conPersona = /(cliente|proveedor|razón social)/.test(sig), esLibro = /debe\|haber/.test(sig) && !/denominación/.test(sig);
      var roles = [];
      for (var c = 0; c < nombres.length; c++) roles.push(rolDeColumna(nombres[c], conPersona));
      var esAsiento = /^cuenta\|denominación\|/.test(sig), esDiario = /^n° asiento\|fecha\|glosa \/ cuenta\|cc\|/.test(sig);
      if (esAsiento) {
        esLibro = false;
        for (var c3 = 0; c3 < nombres.length; c3++) roles[c3] = nombres[c3] === 'cuenta' ? 'cuenta' : nombres[c3] === 'denominación' ? 'den' : nombres[c3] === 'naturaleza' ? 'sec' : (!nombres[c3] || /^(acciones|ver mayor)/.test(nombres[c3])) ? 'acc' : 'dh';
      }
      if (esDiario) { esLibro = true; roles = ['sec', 'sec', 'prim', 'linea', 'dh', 'dh', 'sec', 'acc']; }
      if (esLibro) { // Caja: Cuenta / CC / Debe / Haber van como "líneas" del movimiento
        for (var c2 = 0; c2 < nombres.length; c2++) { if (esDiario) break; if (nombres[c2] === 'cuenta' || nombres[c2] === 'cc') roles[c2] = 'linea'; if (nombres[c2] === 'n°') roles[c2] = 'oculto'; }
      }
      var filas = t.querySelectorAll('tbody > tr');
      for (var r = 0; r < filas.length; r++) {
        var tr = filas[r], tds = tr.children;
        if (esDiario) { // Libro Diario: las filas traen 7 celdas (la glosa/cuenta ocupa 2 columnas)
          if (tds.length !== 7) continue;
          var contD = !(tds[0].textContent || '').trim();
          tr.classList.toggle('mpm-cont', contD); tr.classList.toggle('mpm-card', !contD);
          var rolesD = contD ? ['oculto', 'oculto', 'linea', 'linea', 'linea', 'linea', 'oculto'] : ['sec', 'sec', 'prim', 'linea', 'linea', 'sec', 'acc'];
          var etD = contD ? ['', '', '', 'Debe', 'Haber', 'CC', ''] : ['', '', '', 'Debe', 'Haber', '', ''];
          for (var dd = 0; dd < 7; dd++) {
            tds[dd].setAttribute('data-r', rolesD[dd]);
            if (rolesD[dd] === 'linea') tds[dd].setAttribute('data-l', etD[dd]);
            if (contD && dd === 5 && !(tds[dd].textContent || '').trim()) tds[dd].setAttribute('data-r', 'oculto');
          }
          continue;
        }
        if (tds.length !== nombres.length) continue; // fila de "sin datos", etc.
        var cont = esLibro && !(tds[0].textContent || '').trim();
        tr.classList.toggle('mpm-cont', cont); tr.classList.toggle('mpm-card', !cont);
        for (var d = 0; d < tds.length; d++) {
          var rol = roles[d];
          if (cont && /^(sec|prim|concepto|acc|monto)$/.test(rol)) rol = (esDiario && d === 2) ? 'linea' : 'oculto';
          tds[d].setAttribute('data-r', rol);
          if (rol === 'dh') { tds[d].setAttribute('data-l', (ths[d].textContent || '').trim()); if (!(parseFloat((tds[d].textContent || '').replace(/[^0-9.\-]/g, '')) > 0)) tds[d].setAttribute('data-r', 'oculto'); }
          if (rol === 'linea') tds[d].setAttribute('data-l', (esDiario && d === 2) ? '' : ((ths[d].textContent || '').trim().replace(/^cc$/i, 'CC')).replace(/^cuenta$/i, 'Cuenta'));
        }
      }
      var pies = t.querySelectorAll('tfoot td, tfoot th'), col = 0;
      for (var f = 0; f < pies.length; f++) {
        var span = parseInt(pies[f].getAttribute('colspan') || '1', 10) || 1;
        var txt = (pies[f].textContent || '').trim();
        if (txt && span === 1 && nombres[col] && !/acciones|naturaleza|^$/.test(nombres[col])) pies[f].setAttribute('data-l', (ths[col].textContent || '').trim().replace(/\(.*\)/, '').trim());
        col += span;
      }
    }
  }

  // Personal: cada fila es una tarjeta (nombre arriba, datos con su etiqueta debajo, acciones al final)
  function marcarTablasPersonal() {
    if (!ES_PERSONAL) return;
    var ts = document.querySelectorAll('table');
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i], tab = t.closest('[id^="tab-"]'), idTab = tab ? tab.id : '';
      if (/^tab-(seguridad|alertas|liquidacion)$/.test(idTab)) continue;
      var filasCab = t.querySelectorAll('thead tr'); if (!filasCab.length) continue;
      var ult = filasCab[filasCab.length - 1], ths = ult.children, n = ths.length, nombres = [];
      for (var k = 0; k < n; k++) nombres.push((ths[k].textContent || '').replace(/\s+/g, ' ').trim());
      if (n < 4) continue;
      var esPlanilla = idTab === 'tab-planilla';
      if (esPlanilla) { nombres[0] = 'Trabajador'; nombres[n - 2] = 'Neto a pagar'; nombres[n - 1] = 'Costo empleador'; }
      t.classList.add('mpm-cards');
      var roles = [], inicio = 0;
      if (nombres[0] === '#') { roles.push('oculto'); inicio = 1; }
      var idxMonto = -1;
      for (var c = n - 1; c >= inicio; c--) { if (/(total a pagar|neto a pagar|cts a depositar|^gratificación$|saldo pendiente|sueldo básico|total honorarios)/i.test(nombres[c])) { idxMonto = c; break; } }
      for (var c2 = inicio; c2 < n; c2++) {
        var nm = nombres[c2].toLowerCase();
        if (c2 === inicio) roles.push('prim');
        else if (!nm || /^(acciones?|registrar goce|acción)/.test(nm)) roles.push('acc');
        else if (c2 === idxMonto) roles.push('monto');
        else if (/^estado$/.test(nm)) roles.push('sec');
        else roles.push('dato');
      }
      var filas = t.querySelectorAll('tbody > tr');
      for (var r = 0; r < filas.length; r++) {
        var tr = filas[r], tds = tr.children;
        if (tds.length !== n) continue;
        tr.classList.add('mpm-card'); tr.classList.remove('mpm-cont');
        for (var d = 0; d < n; d++) { tds[d].setAttribute('data-r', roles[d]); if (roles[d] === 'dato') tds[d].setAttribute('data-l', nombres[d].replace(/\s*🔒/, '')); }
      }
      var pies = t.querySelectorAll('tfoot td, tfoot th'), col = 0;
      for (var f = 0; f < pies.length; f++) {
        var span = parseInt(pies[f].getAttribute('colspan') || '1', 10) || 1, txt = (pies[f].textContent || '').trim();
        if (txt && span === 1 && nombres[col] && roles[col] && roles[col] !== 'acc') pies[f].setAttribute('data-l', nombres[col].replace(/\(.*\)/, '').trim());
        col += span;
      }
    }
  }
  function marcarCifras() {
    if (!AUD) return;
    var gs = document.querySelectorAll('#tab-dashboard .grid');
    for (var i = 0; i < gs.length; i++) {
      var g = gs[i];
      if (g.classList.contains('mpm-kpis')) continue;
      if (g.querySelector('canvas, table')) continue;
      if (g.querySelector('[class*="text-2xl"], [class*="text-xl"], [class*="text-3xl"]')) g.classList.add('mpm-kpis');
    }
  }
  function ocultarTutorialAtajos() {
    if (!AUD) return;
    var ds = document.querySelectorAll('#tab-shortcuts div');
    for (var i = 0; i < ds.length; i++) {
      var d = ds[i];
      if (d.classList.contains('mpm-ocultar-m')) continue;
      var h = d.firstElementChild;
      if (h && h.tagName === 'P' && /¿Cómo creo un atajo nuevo\?/.test(h.textContent || '') && /rounded-xl/.test(d.className)) d.classList.add('mpm-ocultar-m');
    }
  }
  function plegarHerramientas() {
    if (!AUD) return;
    var reg = document.getElementById('tab-registro') || document.getElementById('tab-diario');
    if (!reg || reg.querySelector('.mpm-herr-toggle')) return;
    var b = reg.querySelector('button[onclick*="exportToExcel"], button[onclick*="exportToCSV"], button[onclick*="exportDiarioExcel"]');
    if (!b) return;
    var fila = b.parentElement, elems = [fila];
    var sire = document.getElementById('sire-panel'); if (sire && reg.contains(sire)) elems.push(sire);
    var hs = reg.querySelectorAll('h4');
    for (var i = 0; i < hs.length; i++) if (/Conciliar con la Propuesta/i.test(hs[i].textContent || '')) { var c = hs[i].closest('div.rounded-2xl'); if (c && elems.indexOf(c) < 0) elems.push(c); }
    for (var j = 0; j < elems.length; j++) elems[j].classList.add('mpm-herr');
    var t = document.createElement('button'); t.type = 'button'; t.className = 'mpm-herr-toggle no-print'; t.style.display = 'none';
    var txtCerrado = '🛠 Herramientas: exportar, imprimir, conciliar ▾', txtAbierto = '🛠 Ocultar herramientas ▴';
    t.textContent = txtCerrado; t.setAttribute('aria-expanded', 'false');
    t.addEventListener('click', function () {
      var on = !reg.classList.contains('mpm-herr-on');
      reg.classList.toggle('mpm-herr-on', on); t.setAttribute('aria-expanded', on ? 'true' : 'false'); t.textContent = on ? txtAbierto : txtCerrado;
    });
    fila.parentNode.insertBefore(t, fila);
  }
  // Avisos arriba y en orden: primero prueba gratuita / licencia, luego datos de ejemplo (sin tapar títulos ni filas)
  function ordenarAvisos() {
    if (!window.matchMedia(MQ).matches) return;
    var lic = document.getElementById('mps-aviso-lic'), demo = document.getElementById('mpdemo-aviso'), b = document.body;
    if (lic) {
      var tope = demo && b.firstChild === demo ? demo : b.firstChild;
      if (lic !== tope) b.insertBefore(lic, tope);
    }
  }


  // ---------------------------------------------------------------------
  // (2026-12-02b) Barra inferior + hoja «Más», maestros con «+ Nuevo», gráficos sin cuadro en blanco
  // ---------------------------------------------------------------------
  var ICONOS_NAV = { dashboard: 'fa-chart-pie', shortcuts: 'fa-circle-plus', registro: 'fa-book' };
  function textoDeTab(btn) { return (btn.textContent || '').replace(/\s+/g, ' ').replace(/\b\d+\b$/, '').trim(); }
  function seccionActiva() {
    var tabs = document.querySelectorAll('.mpm-tabs [id^="btn-tab-"]');
    for (var i = 0; i < tabs.length; i++) {
      var id = tabs[i].id.replace('btn-tab-', ''), sec = document.getElementById('tab-' + id);
      if (sec && !sec.classList.contains('hidden') && sec.offsetParent !== null) return id;
    }
    return '';
  }
  function sincronizarNav() {
    var nav = document.getElementById('mpm-nav'); if (!nav) return;
    var act = seccionActiva(), bs = nav.querySelectorAll('button[data-tab]');
    for (var i = 0; i < bs.length; i++) { if (bs[i].getAttribute('data-tab') === act) bs[i].setAttribute('aria-current', 'page'); else bs[i].removeAttribute('aria-current'); }
    var mas = nav.querySelector('.mpm-nav-mas');
    if (mas) { var enPrincipal = !!nav.querySelector('button[aria-current=page]'); if (!enPrincipal && act) mas.setAttribute('aria-current', 'page'); else mas.removeAttribute('aria-current'); }
  }
  function cerrarHoja() {
    var h = document.getElementById('mpm-hoja'), f = document.getElementById('mpm-hoja-fondo');
    if (h) h.classList.remove('mpm-abierta'); if (f) f.classList.remove('mpm-abierta');
    var mas = document.querySelector('#mpm-nav .mpm-nav-mas'); if (mas) mas.removeAttribute('aria-expanded');
  }
  function abrirHoja() {
    var h = document.getElementById('mpm-hoja'), f = document.getElementById('mpm-hoja-fondo'); if (!h) return;
    var act = seccionActiva(), tabs = document.querySelectorAll('.mpm-tabs [id^="btn-tab-"]'), html = '<h3>Ir a…</h3><a class="mpm-modulos" href="modulos.html" data-modulos="1"><i class="fa-solid fa-table-cells-large"></i><span>← Módulos</span></a>';
    var cierre = '<button type="button" class="mpm-salir" data-salir="1"><i class="fa-solid fa-right-from-bracket"></i><span>Cerrar sesión</span></button>';
    var verTodo = document.documentElement.classList.contains('mps-ver-todo');
    for (var i = 0; i < tabs.length; i++) {
      if (!verTodo && tabs[i].hasAttribute('data-mps-oculta')) continue; // vista por perfil (mypecar-vistas.js)
      var id = tabs[i].id.replace('btn-tab-', ''), ic = tabs[i].querySelector('i[class*="fa-"]');
      html += '<button type="button" data-ir="' + id + '"' + (id === act ? ' aria-current="page"' : '') + '><i class="' + (ic ? ic.className : 'fa-solid fa-circle') + '"></i><span>' + textoDeTab(tabs[i]).replace(/[<>&]/g, '') + '</span></button>';
    }
    h.innerHTML = html + cierre;
    var nv = document.getElementById('mpm-nav'), alto = nv ? nv.offsetHeight : 0;
    if (alto) { h.style.bottom = alto + 'px'; f.style.bottom = alto + 'px'; }
    h.classList.add('mpm-abierta'); f.classList.add('mpm-abierta');
    var mas = nv && nv.querySelector('.mpm-nav-mas'); if (mas) mas.setAttribute('aria-expanded', 'true');
  }
  // Módulos sin barra propia (Activos Fijos, Reportes, Auditoría, Inventario, Producción): Panel (si existe) y las primeras pestañas
  function defsGenericos(tabs) {
    var ids = [], i;
    for (i = 0; i < tabs.length; i++) ids.push(tabs[i].id.replace('btn-tab-', ''));
    var vis = [];
    for (i = 0; i < ids.length; i++) { var t = tabs[i]; if (t.hasAttribute('data-mps-oculta') && !document.documentElement.classList.contains('mps-ver-todo')) continue; vis.push(ids[i]); }
    var pri = [];
    if (vis.indexOf('dashboard') >= 0) pri.push('dashboard');
    for (i = 0; i < vis.length && pri.length < 4; i++) if (pri.indexOf(vis[i]) < 0 && !/^(seguridad|alertas|settings|ajustes)$/.test(vis[i])) pri.push(vis[i]);
    var out = [];
    for (i = 0; i < pri.length; i++) {
      var b = document.getElementById('btn-tab-' + pri[i]), ic = b && b.querySelector('i[class*="fa-"]');
      var nom = b ? textoDeTab(b) : pri[i]; if (nom.length > 12) nom = nom.split(' ')[0];
      var cls = ic ? (ic.className.match(/fa-(?!solid|regular|brands)[a-z0-9-]+/) || [ICONOS_NAV.registro])[0] : 'fa-circle';
      out.push([pri[i], nom, cls, '']);
    }
    return out;
  }
  function montarNavInferior() {
    if (document.getElementById('mpm-nav')) return;
    var tabs = document.querySelectorAll('.mpm-tabs [id^="btn-tab-"]');
    if (!tabs.length) return;
    var nav = document.createElement('nav'); nav.id = 'mpm-nav'; nav.className = 'no-print'; nav.setAttribute('aria-label', 'Navegación principal');
    var idLista = document.getElementById('btn-tab-registro') ? 'registro' : 'diario';
    var defs = !AUD ? defsGenericos(tabs) : ES_PERSONAL ? [['dashboard', 'Panel', ICONOS_NAV.dashboard, ''], ['ficha', 'Ficha', 'fa-id-card', 'mpm-nav-reg'], ['planilla', 'Planilla', 'fa-money-check-dollar', '']] : [['dashboard', 'Panel', ICONOS_NAV.dashboard, ''], ['shortcuts', 'Registrar', ICONOS_NAV.shortcuts, 'mpm-nav-reg'], [idLista, idLista === 'diario' ? 'Diario' : (/Movimientos/i.test(textoDeTab(document.getElementById('btn-tab-registro'))) ? 'Movimientos' : 'Registro'), ICONOS_NAV.registro, '']];
    if (defs.length < 4) {
      var usados = defs.map(function (d) { return d[0]; }), pref = ['resumen', 'conciliacion', 'clientes', 'proveedores', 'mayor', 'contratos'], orden = [], k;
      for (k = 0; k < pref.length; k++) orden.push(pref[k]);
      for (k = 0; k < tabs.length; k++) orden.push(tabs[k].id.replace('btn-tab-', ''));
      for (var pasada = 0; pasada < 2; pasada++) for (k = 0; k < orden.length && defs.length < 4; k++) {
        var id4 = orden[k], b4 = document.getElementById('btn-tab-' + id4);
        if (!b4 || usados.indexOf(id4) >= 0 || (pasada === 0 && /^(seguridad|alertas|settings|ajustes)$/.test(id4)) || (b4.hasAttribute('data-mps-oculta') && !document.documentElement.classList.contains('mps-ver-todo'))) continue;
        var ic4 = b4.querySelector('i[class*="fa-"]'), nom4 = textoDeTab(b4); if (nom4.length > 12) nom4 = nom4.split(' ')[0];
        var cl4 = ic4 ? (ic4.className.match(/fa-(?!solid|regular|brands)[a-z0-9-]+/) || ['fa-circle'])[0] : 'fa-circle';
        defs.push([id4, nom4, cl4, '']); usados.push(id4);
      }
    }
    var html = '';
    for (var i = 0; i < defs.length; i++) if (document.getElementById('btn-tab-' + defs[i][0])) html += '<button type="button" data-tab="' + defs[i][0] + '" class="' + defs[i][3] + '"><i class="fa-solid ' + defs[i][2] + '"></i><span>' + defs[i][1] + '</span></button>';
    html += '<button type="button" class="mpm-nav-mas"><i class="fa-solid fa-ellipsis"></i><span>Más</span></button>';
    nav.innerHTML = html;
    var fondo = document.createElement('div'); fondo.id = 'mpm-hoja-fondo'; fondo.className = 'no-print';
    var hoja = document.createElement('div'); hoja.id = 'mpm-hoja'; hoja.className = 'no-print'; hoja.setAttribute('role', 'dialog'); hoja.setAttribute('aria-label', 'Más secciones');
    document.body.appendChild(nav); document.body.appendChild(fondo); document.body.appendChild(hoja);
    document.body.classList.add('mpm-conav');
    var barra = document.querySelector('.mpm-tabs'), hd = document.querySelector('header');
    if (barra && hd) { var el = barra; while (el.parentElement && el.parentElement !== hd && el.parentElement.children.length === 1) el = el.parentElement; el.classList.add('mpm-sintabs'); }
    nav.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      if (b.classList.contains('mpm-nav-mas')) { if (b.getAttribute('aria-expanded') === 'true') cerrarHoja(); else abrirHoja(); return; }
      cerrarHoja();
      var t = document.getElementById('btn-tab-' + b.getAttribute('data-tab')); if (t) { t.click(); window.scrollTo(0, 0); setTimeout(sincronizarNav, 60); }
    });
    fondo.addEventListener('click', cerrarHoja);
    hoja.addEventListener('click', function (e) {
      var s = e.target.closest ? e.target.closest('button[data-salir]') : null;
      if (s) { cerrarHoja(); try { if (window.MypecarLogin && MypecarLogin.cerrarSesion) MypecarLogin.cerrarSesion(); } catch (x) {} return; }
      var b = e.target.closest ? e.target.closest('button[data-ir]') : null; if (!b) return;
      var t = document.getElementById('btn-tab-' + b.getAttribute('data-ir')); cerrarHoja(); if (t) { t.click(); window.scrollTo(0, 0); setTimeout(sincronizarNav, 60); }
    });
    sincronizarNav();
  }

  // Maestros: la lista primero; el formulario se abre con «+ Nuevo» (y solo al editar)
  function plegarMaestro(idSeccion, idForm, idTitulo, textoBoton, rxTecnicos) {
    var sec = document.getElementById(idSeccion), form = document.getElementById(idForm);
    if (!AUD || !sec || !form || sec.querySelector('.mpm-nuevo')) return;
    var card = form.closest('div.rounded-2xl'); if (!card || !card.parentNode) return;
    card.classList.add('mpm-form-plegado');
    var nuevo = document.createElement('button'); nuevo.type = 'button'; nuevo.className = 'mpm-nuevo no-print'; nuevo.style.display = 'none';
    nuevo.innerHTML = '<i class="fa-solid fa-plus"></i> ' + textoBoton;
    card.parentNode.insertBefore(nuevo, card);
    function abrir(scroll) { card.classList.add('mpm-abierto'); if (scroll) setTimeout(function () { try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 80); }
    function cerrar() { card.classList.remove('mpm-abierto'); }
    nuevo.addEventListener('click', function () { if (card.classList.contains('mpm-abierto')) cerrar(); else abrir(true); });
    var titulo = document.getElementById(idTitulo);
    if (titulo && window.MutationObserver) new MutationObserver(function () { if (/Editar/i.test(titulo.textContent || '')) abrir(true); }).observe(titulo, { childList: true, characterData: true, subtree: true });
    form.addEventListener('submit', function () { setTimeout(function () { if (form.checkValidity()) cerrar(); }, 500); });
    card.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('button') : null; if (b && /^\s*Cancelar\s*$/.test(b.textContent || '')) setTimeout(cerrar, 100); });
    // botones técnicos (reconstruir / reparar): dentro de «Herramientas»
    var bs = sec.querySelectorAll('button'), tec = [];
    for (var i = 0; i < bs.length; i++) if (rxTecnicos.test(bs[i].textContent || '') && !card.contains(bs[i])) tec.push(bs[i]);
    if (tec.length) {
      for (var j = 0; j < tec.length; j++) tec[j].classList.add('mpm-tec');
      var tg = document.createElement('button'); tg.type = 'button'; tg.className = 'mpm-tec-toggle no-print'; tg.style.display = 'none'; tg.textContent = '🛠 Herramientas ▾';
      tg.addEventListener('click', function () { var on = !tec[0].classList.contains('mpm-tec-on'); for (var k = 0; k < tec.length; k++) tec[k].classList.toggle('mpm-tec-on', on); tg.textContent = on ? '🛠 Ocultar herramientas ▴' : '🛠 Herramientas ▾'; });
      tec[0].parentNode.insertBefore(tg, tec[0]);
    }
  }
  function maestros() {
    plegarMaestro('tab-clientes', 'form-cliente', 'cliente-form-title', 'Nuevo cliente', /Reconstruir desde ventas|Reparar nombres/);
    plegarMaestro('tab-proveedores', 'form-proveedor', 'proveedor-form-title', 'Nuevo proveedor', /Reconstruir|Reparar nombres/);
  }

  // Gráficos: si no se dibujaron, se reintenta; si no hay datos, se avisa en vez de dejar un cuadro en blanco
  function vigilarGraficos() {
    if (!AUD || !window.Chart || !Chart.getChart) return;
    var cs = document.querySelectorAll('canvas[id^="chart"]');
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i]; if (!c.offsetParent && !c.classList.contains('mpm-oculto-grafico')) { /* pestaña oculta: no hace falta */ }
      var ch = Chart.getChart(c);
      if (!ch && c.offsetParent) { try { if (typeof initializeChart === 'function') initializeChart(); if (typeof updateChart === 'function') updateChart(); ch = Chart.getChart(c); } catch (e) {} }
      if (!ch) continue;
      try { if (c.offsetParent) { if (typeof updateChart === 'function') updateChart(); if (c.width < 20 || c.clientWidth < 20) ch.resize(); } } catch (e) {}
      var tot = 0, ds = (ch.data && ch.data.datasets) || [];
      for (var d = 0; d < ds.length; d++) for (var k = 0; k < (ds[d].data || []).length; k++) tot += Math.abs(parseFloat(ds[d].data[k]) || 0);
      var cont = c.parentElement, msg = cont.parentElement && cont.parentElement.querySelector('.mpm-vacio');
      if (tot === 0) {
        if (!msg) { msg = document.createElement('div'); msg.className = 'mpm-vacio'; msg.textContent = 'Todavía no hay datos para este gráfico en el periodo elegido.'; cont.parentNode.insertBefore(msg, cont.nextSibling); }
        cont.classList.add('mpm-grafico-vacio');
      } else { cont.classList.remove('mpm-grafico-vacio'); if (msg) msg.remove(); }
    }
  }
  setInterval(function () { if (document.visibilityState === 'visible') { try { vigilarGraficos(); sincronizarNav(); } catch (e) {} } }, 1500);


  // ---------------------------------------------------------------------
  // (2026-12-02c) Formulario: barra con total + Registrar, cuenta contable automática, Ajustes en acordeones
  // ---------------------------------------------------------------------
  var FORMS = [
    { form: 'form-venta', total: 'venta-total' },
    { form: 'form-compra', total: 'compra-total' },
    { form: 'form-movimiento', total: 'cuadre-valor', etiqueta: 'Diferencia' },
    { form: 'form-asiento', total: 'cuadre-valor', etiqueta: 'Diferencia' }
  ];
  function barraAccion() {
    if (!AUD) return;
    var cfg = null; for (var i = 0; i < FORMS.length; i++) if (document.getElementById(FORMS[i].form)) { cfg = FORMS[i]; break; }
    if (!cfg) return;
    var bar = document.getElementById('mpm-accion');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'mpm-accion'; bar.className = 'no-print';
      bar.innerHTML = '<div><span class="mpm-ac-lab"></span><b class="mpm-ac-val"></b></div><button type="button">Registrar</button>';
      bar.querySelector('button').addEventListener('click', function () {
        var f = document.getElementById(cfg.form); if (!f) return;
        if (f.requestSubmit) f.requestSubmit(); else { var b = f.querySelector('[type=submit]'); if (b) b.click(); }
      });
      document.body.appendChild(bar);
    }
    var sec = document.getElementById('tab-shortcuts');
    var visible = !!(sec && !sec.classList.contains('hidden') && sec.offsetParent !== null && window.matchMedia(MQ).matches);
    bar.classList.toggle('mpm-on', visible); document.body.classList.toggle('mpm-conbarra', visible);
    if (visible) {
      var src = document.getElementById(cfg.total), v = src ? (src.value !== undefined && src.tagName === 'INPUT' ? src.value : src.textContent) : '';
      bar.querySelector('.mpm-ac-lab').textContent = cfg.etiqueta || 'Total del comprobante';
      bar.querySelector('.mpm-ac-val').textContent = (v || '').trim() || 'S/ 0.00';
    }
  }
  function cuentaVenta() {
    if (!AUD) return;
    var inp = document.getElementById('venta-cuenta-input'); if (!inp) return;
    var cont = inp.parentElement; if (!cont) return;
    if (!cont.classList.contains('mpm-av')) {
      cont.classList.add('mpm-av');
      var t = document.createElement('button'); t.type = 'button'; t.className = 'mpm-av-toggle no-print'; t.id = 'mpm-av-toggle';
      t.addEventListener('click', function () { cont.classList.toggle('mpm-av-on'); resumenCuenta(); });
      cont.parentNode.insertBefore(t, cont);
      inp.addEventListener('input', function () { if (!inp.value) inp.dataset.mpmBorrado = '1'; else delete inp.dataset.mpmBorrado; resumenCuenta(); });
      inp.addEventListener('invalid', function () { cont.classList.add('mpm-av-on'); resumenCuenta(); });
      var form = inp.form; if (form) form.addEventListener('submit', function () { setTimeout(function () { delete inp.dataset.mpmBorrado; }, 600); });
    }
    function resumenCuenta() {
      var t = document.getElementById('mpm-av-toggle'); if (!t) return;
      var v = (inp.value || '').trim();
      t.innerHTML = '<span>Cuenta contable: <b>' + (v ? v.replace(/[<>&]/g, '') : 'elige una') + '</b></span><span>' + (cont.classList.contains('mpm-av-on') ? 'ocultar ▴' : 'cambiar ▾') + '</span>';
    }
    if (window.matchMedia(MQ).matches && !inp.value && document.activeElement !== inp && !inp.dataset.mpmBorrado && typeof getAccountName === 'function') {
      try { inp.value = '701 - ' + getAccountName('701'); if (typeof previewCuenta === 'function') previewCuenta(); } catch (e) {}
    }
    resumenCuenta();
  }
  function acordeonAjustes() {
    if (!AUD) return;
    var sec = document.getElementById('tab-settings'); if (!sec) return;
    var cards = sec.querySelectorAll('div.rounded-2xl'), primero = true;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.dataset.mpmAcc || c.closest('.mpm-acc') && c.closest('.mpm-acc') !== c) continue;
      if (c.parentElement !== sec && !(c.parentElement && c.parentElement.parentElement === sec)) continue; // solo tarjetas de primer nivel
      var h = c.querySelector('h3, h4'); if (!h) continue;
      var cab = h; while (cab.parentElement && cab.parentElement !== c) cab = cab.parentElement;
      if (!cab.parentElement) continue;
      c.dataset.mpmAcc = '1'; c.classList.add('mpm-acc'); cab.classList.add('mpm-acc-cab');
      if (primero) { c.classList.add('mpm-acc-on'); primero = false; }
      cab.addEventListener('click', (function (card) { return function (e) { if (e.target.closest && e.target.closest('button, a, input, select')) return; card.classList.toggle('mpm-acc-on'); }; })(c));
    }
  }

  function decorarLineasAsiento() {
    if (!AUD) return;
    var cont = document.getElementById('lineas-container'); if (!cont) return;
    var etiquetas = ['Cuenta contable', 'Centro de costo', 'Debe (S/.)', 'Haber (S/.)', ''];
    var filas = cont.querySelectorAll('.grid.grid-cols-12');
    for (var i = 0; i < filas.length; i++) { var h = filas[i].children; for (var k = 0; k < h.length && k < 5; k++) if (etiquetas[k] && h[k].getAttribute('data-l') !== etiquetas[k]) h[k].setAttribute('data-l', etiquetas[k]); }
    var cab = cont.previousElementSibling; if (cab && cab.classList && cab.classList.contains('grid') && !cab.classList.contains('mpm-ocultar-m')) cab.classList.add('mpm-ocultar-m');
  }
  function ocultarAyudasDiario() {
    if (!AUD) return;
    var sec = document.getElementById('tab-shortcuts'); if (!sec) return;
    var us = sec.querySelectorAll('ul');
    for (var i = 0; i < us.length; i++) if (/01 Registro de Ventas/.test(us[i].textContent || '') && /Personal/.test(us[i].textContent || '')) us[i].classList.add('mpm-ocultar-m');
    var ps = sec.querySelectorAll('p');
    for (var j = 0; j < ps.length; j++) if (/^\s*(Solo precargan las cuentas|Nota: "Recibos por Honorarios")/.test(ps[j].textContent || '')) ps[j].classList.add('mpm-ocultar-m');
  }
  function ocultarAyudaGastosReparados() {
    if (!AUD) return;
    var sec = document.getElementById('tab-gastosreparados'); if (!sec) return;
    var cajas = sec.querySelectorAll('div.rounded-2xl');
    for (var i = 0; i < cajas.length; i++) {
      var c = cajas[i]; if (!/Gastos reales sin comprobante de pago válido/.test(c.textContent || '') || c.dataset.mpmR) continue;
      c.dataset.mpmR = '1'; var ps = c.querySelectorAll('p');
      for (var k = 1; k < ps.length; k++) ps[k].classList.add('mpm-ocultar-m');
    }
  }
  function ocultarAyudaSunat() {
    if (!AUD) return;
    var ps = document.querySelectorAll('form p');
    for (var i = 0; i < ps.length; i++) if (/^\s*SUNAT no permite autocompletar/.test(ps[i].textContent || '')) ps[i].classList.add('mpm-ocultar-m');
  }
  document.addEventListener('input', function () { try { barraAccion(); } catch (e) {} });
  setInterval(function () { if (document.visibilityState === 'visible') { try { barraAccion(); cuentaVenta(); } catch (e) {} } }, 700);


  // (2026-12-03) Encabezado que se recoge al bajar (solo celular): queda fija la franja de pestañas; arriba vuelve a su tamaño normal
  function fijarCabecera() {
    var h = document.querySelector('header'); if (!h) return;
    var nav = h.querySelector('.mpm-tabs');
    if (!nav || !window.matchMedia(MQ).matches) { h.classList.remove('mpm-sticky'); h.style.removeProperty('--mpm-oculto'); return; }
    var oculto = Math.max(0, Math.round(nav.getBoundingClientRect().top - h.getBoundingClientRect().top - 2));
    if (h.style.getPropertyValue('--mpm-oculto') !== oculto + 'px') h.style.setProperty('--mpm-oculto', oculto + 'px');
    h.classList.add('mpm-sticky');
  }
  var yAntes = 0, hastaCuando = 0;
  function compactarCabecera() {
    var h = document.querySelector('header'); if (!h) return;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0, ahora = Date.now();
    if (!window.matchMedia(MQ).matches) { h.classList.remove('mpm-comp'); yAntes = y; return; }
    // Al achicarse el encabezado la página cambia de alto y el navegador ajusta el desplazamiento solo: se ignora ese ajuste
    if (ahora < hastaCuando) { yAntes = y; return; }
    var cambio = false, comp = h.classList.contains('mpm-comp');
    if (y < 12) { if (comp) { h.classList.remove('mpm-comp'); cambio = true; } }
    else if (y > yAntes + 6 && y > 90) { if (!comp) { h.classList.add('mpm-comp'); cambio = true; } }
    else if (y < yAntes - 6) { if (comp) { h.classList.remove('mpm-comp'); cambio = true; } }
    if (cambio) hastaCuando = ahora + 120;
    yAntes = y;
  }
  window.addEventListener('scroll', compactarCabecera, { passive: true });
  window.addEventListener('resize', fijarCabecera);
  window.addEventListener('orientationchange', function () { setTimeout(fijarCabecera, 300); });
  window.addEventListener('load', function () { setTimeout(fijarCabecera, 400); setTimeout(fijarCabecera, 2500); });
  setInterval(function () { if (document.visibilityState === 'visible') { try { fijarCabecera(); } catch (e) {} } }, 1500);

  function centrarActiva() {
    if (!window.matchMedia(MQ).matches) return;
    var bar = document.querySelector('.mpm-tabs');
    if (!bar) return;
    var tabs = bar.querySelectorAll('[id^="btn-tab-"]');
    var activa = null;
    for (var i = 0; i < tabs.length; i++) {
      var c = tabs[i].className || '';
      if (/bg-white|bg-emerald-50|bg-violet-50|bg-indigo-50|bg-teal-50|active|text-(emerald|violet|purple|indigo|teal)-[67]00/.test(c) &&
          !/text-white/.test(c)) { activa = tabs[i]; break; }
    }
    if (activa) {
      var x = activa.offsetLeft - (bar.clientWidth - activa.offsetWidth) / 2;
      bar.scrollTo ? bar.scrollTo({ left: x, behavior: 'smooth' }) : (bar.scrollLeft = x);
    }
  }

  function init() {
    inject();
    marcarPestañas();
    fijarCabecera();
    marcarCamposAnchos();
    marcarTablas();
    marcarRecuadros();
    nombrarControles();
    marcarListasEnTarjetas(); marcarTablasPersonal(); marcarCifras(); ocultarTutorialAtajos(); plegarHerramientas(); ordenarAvisos(); montarNavInferior(); maestros(); cuentaVenta(); acordeonAjustes(); ocultarAyudaSunat(); barraAccion(); decorarLineasAsiento(); ocultarAyudasDiario();

    // Las tablas se dibujan con JavaScript: re-marcar cuando cambia el contenido.
    if (window.MutationObserver) {
      var pend = false;
      new MutationObserver(function () {
        if (pend) return; pend = true;
        setTimeout(function () { pend = false; fijarCabecera(); marcarTablas(); marcarCamposAnchos(); marcarRecuadros(); nombrarControles(); marcarListasEnTarjetas(); marcarTablasPersonal(); marcarCifras(); ocultarTutorialAtajos(); plegarHerramientas(); ordenarAvisos(); montarNavInferior(); maestros(); cuentaVenta(); acordeonAjustes(); ocultarAyudaSunat(); barraAccion(); decorarLineasAsiento(); ocultarAyudasDiario(); ocultarAyudaGastosReparados(); }, 120);
      }).observe(document.body, { childList: true, subtree: true });
    }

    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[id^="btn-tab-"]') : null;
      if (t) setTimeout(centrarActiva, 120);
    });
    setTimeout(centrarActiva, 400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // Tailwind CDN agrega sus estilos tarde: reinyectar al final para quedar ultimos.
  window.addEventListener('load', function () {
    var viejo = document.getElementById('mypecar-mobile-css');
    if (viejo) { viejo.parentNode.removeChild(viejo); }
    inject();
  });
})();
