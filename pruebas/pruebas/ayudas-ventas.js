'use strict';
// Registra una venta por el formulario real de 01 Ventas (boleta a público en general, en el periodo activo).
async function registrarVenta(page, { concepto, base, igv, numero }) {
  await page.waitForFunction(() => [...document.querySelectorAll('#cuenta-datalist option')].some(o => /^70/.test(o.value)) && typeof config !== 'undefined' && !!config.periodoActivo, null, { timeout: 15000 });
  await page.evaluate(({ concepto, base, igv, numero }) => {
    const per = config.periodoActivo;
    const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    switchTab('shortcuts');
    set('venta-fecha-emision', per + '-05'); set('venta-tipo-doc', '03'); set('venta-serie', 'B001'); set('venta-numero', String(numero));
    const pg = document.getElementById('venta-publico-general'); if (!pg.checked) pg.click();
    set('venta-concepto', concepto); set('venta-base-gravada', String(base)); set('venta-igv', String(igv));
    const op = [...document.querySelectorAll('#cuenta-datalist option')].find(o => /^70/.test(o.value));
    set('venta-cuenta-input', op.value);
    document.getElementById('form-venta').requestSubmit();
  }, { concepto, base, igv, numero });
  await page.waitForFunction((c) => sales.some(s => s.concepto === c), concepto, { timeout: 15000 });
}
async function ventasReales(page) { return page.evaluate(() => sales.filter(s => !s.esDemo).map(s => s.concepto)); }
module.exports = { registrarVenta, ventasReales };
