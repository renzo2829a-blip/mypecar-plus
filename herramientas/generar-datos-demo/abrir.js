// Abre un módulo REAL de MYPECAR PLUS en un navegador sin conexión (Playwright) para ejecutar su propio código.
// Requisitos: Playwright, y definir las variables de entorno:
//   MPS_APP_DIR  carpeta con copias de los 9 módulos + mypecar-*.js SIN los atributos integrity/crossorigin (ver generar.sh)
//   MPS_SUPABASE_JS  ruta a supabase.js (UMD) de @supabase/supabase-js (para que el módulo cargue)
const { chromium } = require('playwright');
const DIR = process.env.MPS_APP_DIR, SB = process.env.MPS_SUPABASE_JS;
async function abrir(modulo, opts = {}) {
  const browser = await chromium.launch({ args: ['--lang=es'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-PE', timezoneId: 'America/Lima' });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.route(/^https?:/, r => { const u = r.request().url(); if (u.includes('supabase.js')) return r.fulfill({ path: SB, contentType: 'application/javascript' }); return r.abort(); });
  await page.route(/mypecar-login\.js/, r => r.fulfill({ body: "window.MypecarLogin={asegurarAcceso:async()=>({user:{email:'demo@x.pe'}}),pedirMiNombre(){},invitarANombre(){}};", contentType: 'application/javascript' }));
  await page.goto('file://' + DIR + '/' + modulo); await page.waitForTimeout(opts.espera || 3000);
  return { browser, ctx, page, errs };
}
module.exports = { abrir };
