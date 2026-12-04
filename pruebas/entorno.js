// Entorno de las pruebas: sirve el sitio en una dirección local, abre Chromium y desvía TODA
// llamada a Supabase hacia el Supabase falso en memoria. Las librerías externas (CDN) se sirven
// desde copias locales para que las pruebas no dependan de internet; cualquier otra dirección
// externa se bloquea, así ninguna prueba puede salir a producción por error.
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { SupabaseFalso, EMPRESA_A } = require('./supabase-falso');

const RAIZ_SITIO = process.env.MYPECAR_SITIO || path.join(__dirname, '..', 'dist');
const NM = path.join(__dirname, 'node_modules');
const REF = 'byucdwgerwpoqicklycf';

const LIBRERIAS = [
  [/supabase-js@[^/]+\/dist\/umd\/supabase\.js/, path.join(NM, '@supabase/supabase-js/dist/umd/supabase.js')],
  [/chart\.js@[^/]+\/dist\/chart\.umd\.js/, path.join(NM, 'chart.js/dist/chart.umd.js')],
  [/exceljs\/[^/]+\/exceljs\.min\.js/, path.join(NM, 'exceljs/dist/exceljs.min.js')],
  [/xlsx\/[^/]+\/xlsx\.full\.min\.js/, path.join(NM, 'xlsx/dist/xlsx.full.min.js')],
  [/jszip\/[^/]+\/jszip\.min\.js/, path.join(NM, 'jszip/dist/jszip.min.js')],
  [/jspdf\/[^/]+\/jspdf\.umd\.min\.js/, path.join(NM, 'jspdf/dist/jspdf.umd.min.js')],
  [/jspdf-autotable\/[^/]+\/jspdf\.plugin\.autotable\.min\.js/, path.join(NM, 'jspdf-autotable/dist/jspdf.plugin.autotable.min.js')],
  [/html2canvas\/[^/]+\/html2canvas\.min\.js/, path.join(NM, 'html2canvas/dist/html2canvas.min.js')]
];

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4' };

function iniciarServidor() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let ruta = decodeURIComponent(req.url.split('?')[0]);
      if (ruta === '/') ruta = '/index.html';
      if (ruta === '/modulos') ruta = '/modulos.html';
      const archivo = path.join(RAIZ_SITIO, ruta);
      if (!archivo.startsWith(RAIZ_SITIO) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.writeHead(404); res.end('no existe'); return; }
      res.writeHead(200, { 'content-type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
      fs.createReadStream(archivo).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}` }));
  });
}

async function iniciarNavegador() {
  const opciones = { headless: true };
  if (process.env.MYPECAR_CHROME) opciones.executablePath = process.env.MYPECAR_CHROME;
  return chromium.launch(opciones);
}

// Crea una "persona" con su propio navegador limpio (como un equipo distinto).
// opciones.sesion=false → sin sesión iniciada (debe aparecer el ingreso).
async function nuevoContexto(navegador, base, opciones = {}) {
  const sb = opciones.supabase || new SupabaseFalso();
  const ctx = await navegador.newContext({ serviceWorkers: 'block', viewport: { width: 1366, height: 900 }, locale: 'es-PE', timezoneId: 'America/Lima' });
  const errores = [];
  const externas = [];

  const sesion = opciones.sesion === false ? null : sb.sesion();
  const empresa = opciones.empresa === undefined ? EMPRESA_A : opciones.empresa;
  await ctx.addInitScript(({ ref, sesion, empresa }) => {
    try {
      if (sessionStorage.getItem('__prueba_sembrada')) return;
      sessionStorage.setItem('__prueba_sembrada', '1');
      if (sesion) localStorage.setItem('sb-' + ref + '-auth-token', JSON.stringify(sesion));
      if (empresa) localStorage.setItem('mypecar_empresa_activa', JSON.stringify(empresa));
      localStorage.setItem('mps_tu_nombre_pospuesto', '1');
    } catch (e) { /* sin almacenamiento */ }
  }, { ref: REF, sesion, empresa });

  await ctx.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.startsWith(base)) return route.continue();
    if (/\.supabase\.co\//.test(url)) {
      const r = sb.responder(req.method(), url, req.postData(), req.headers());
      return route.fulfill({
        status: r.status,
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...(r.headers || {}) },
        body: r.json === null || r.json === undefined ? '' : JSON.stringify(r.json)
      });
    }
    for (const [re, archivo] of LIBRERIAS) {
      if (re.test(url)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(archivo) });
    }
    if (/cdn\.tailwindcss\.com/.test(url)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.tailwind = window.tailwind || {};' });
    if (/\.css(\?|$)|fonts\.googleapis\.com/.test(url)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (/tesseract|pdf\.min\.js|pdf\.worker/.test(url)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    externas.push(url);
    return route.abort();
  });

  ctx.on('page', (p) => vigilarPagina(p, errores));
  return { ctx, sb, errores, externas };
}

function vigilarPagina(page, errores) {
  page.on('pageerror', (e) => errores.push(`[${nombreCorto(page.url())}] ${e.message}`));
  // Errores que la propia app atrapa y solo anota en la consola (por ejemplo "Fallo al pintar…"):
  // la app sigue, pero algo no funcionó y la prueba debe enterarse.
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/ReferenceError|TypeError|SyntaxError|RangeError|is not defined|is not a function|Fallo al pintar/i.test(t)) errores.push(`[${nombreCorto(page.url())}] consola: ${t.slice(0, 300)}`);
  });
  page.on('dialog', (d) => d.accept().catch(() => {}));
}
function nombreCorto(url) { try { return decodeURIComponent(new URL(url).pathname).replace(/^\//, ''); } catch (e) { return url; } }

// Abre un módulo y espera a que haya pasado el control de acceso (página liberada y el enlace
// "← Módulos" o la barra de empresa ya puestos por mypecar-login.js).
async function abrirModulo(page, base, archivo, opciones = {}) {
  await page.goto(base + '/' + encodeURI(archivo), { waitUntil: 'load' });
  if (opciones.esperarIngreso === false) return;
  await page.waitForFunction(() => !document.documentElement.classList.contains('mps-esperando') && !!document.querySelector('[data-mps-extra], #mps-barra'), null, { timeout: opciones.timeout || 30000 });
  // El nombre de la empresa en el encabezado se completa un instante después (lo trae de la nube).
  if (opciones.empresaEsperada) {
    await page.waitForFunction((n) => ((document.querySelector('header') || document.getElementById('mps-barra') || document.body).innerText || '').toUpperCase().includes(n), opciones.empresaEsperada, { timeout: 15000 });
  }
}

module.exports = { iniciarServidor, iniciarNavegador, nuevoContexto, abrirModulo, RAIZ_SITIO };
