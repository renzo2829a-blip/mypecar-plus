// Genera los datos de ejemplo COHERENTES ejecutando el código REAL de cada módulo. Salida: etapas/*.json
const fs = require('fs'); const { abrir } = require('./abrir.js'); const { construir, r2 } = require('./dataset.js');
fs.mkdirSync('etapas', { recursive: true });
const D = construir();
async function enModulo(archivo, fn, arg) {
  const { browser, page, errs } = await abrir(archivo, { espera: 4500, id: 'gall' });
  try { const r = await page.evaluate(fn, arg); r.__errs = errs.slice(0, 5); return r; } finally { await browser.close(); }
}
const guardar = (n, o) => fs.writeFileSync('etapas/' + n + '.json', JSON.stringify(o));
const cargar = n => JSON.parse(fs.readFileSync('etapas/' + n + '.json', 'utf8'));
const etapas = process.argv.slice(2).length ? process.argv.slice(2) : ['01', '02', '05', '06', '03', '09', '04'];
(async () => {
  if (etapas.includes('01')) {
    const o = await enModulo('108 01 Registro de Ventas Mypecar Plus.html', async (D) => {
      const res = { err: [], asientos: [], movs: [], sales: [] };
      config.productos = D.PRODUCTOS.map(p => ({ codigo: p.codigo, nombre: p.nombre, unidad: p.unidad, stockMinimo: p.stockMinimo, controlaStock: true }));
      config.tiposVenta = [{ codigo: 'TIENDA', nombre: 'Tienda' }, { codigo: 'ONLINE', nombre: 'En línea' }]; config.puntosVenta = [{ codigo: 'PV1', nombre: 'Principal' }];
      clientes = D.CLIENTES.map(c => ({ ...c }));
      D.salesPorMes.forEach((lista, k) => lista.forEach(v => { if (v._credito && k < 2) { const dia = Math.min(28, 10 + (v.id % 12)); v.cobros = [{ id: 1, fecha: D.PER[k + 1] + '-' + String(dia).padStart(2, '0'), monto: v.total, detraccion: 0, medio: 'Transferencia', cuenta: '1041', pagador: v.clienteRazonSocial, referencia: 'TRF-' + v.numero, registradoPor: 'Demo', fechaRegistro: '2026-01-01T00:00:00.000Z' }]; } }));
      D.PER.forEach((p, k) => { periodsData[p] = { sales: D.salesPorMes[k].map(v => ({ ...v })), lineasManuales: [] }; });
      for (let k = 0; k < 3; k++) {
        const p = D.PER[k]; config.periodoActivo = p; sales = periodsData[p].sales; lineasManuales = [];
        try { generateAsientoResumen(); } catch (e) { res.err.push(e.message); }
        const a = window._ultimoAsientoResumen; res.asientos.push({ p, lineas: a ? a.lineas : null });
        res.sales.push(sales.map(v => { const c = { ...v }; delete c._credito; return c; }));
        sales.forEach(v => movimientosDeItemsVenta(v, p).forEach(m => res.movs.push(m)));
      }
      res.clientes = clientes; res.productos = config.productos; return res;
    }, D);
    guardar('01', o); console.log('01 ok', o.err, o.__errs);
  }
  if (etapas.includes('02')) {
    const o = await enModulo('108 02 Registro de Compras Mypecar Plus.html', async (D) => {
      const res = { err: [], asientos: [], movs: [], purchases: [] };
      config.productos = D.PRODUCTOS.map(p => ({ codigo: p.codigo, nombre: p.nombre, unidad: p.unidad, stockMinimo: p.stockMinimo, controlaStock: true })); config.puntosVenta = [{ codigo: 'PV1', nombre: 'Principal' }];
      proveedores = D.PROVEEDORES.concat(D.ACTIVOS_PROV).map(p => ({ ...p }));
      D.PER.forEach((p, k) => { periodsData[p] = { purchases: D.purchasesPorMes[k].map(c => ({ ...c })), lineasManuales: [] }; });
      for (let k = 0; k < 3; k++) {
        const p = D.PER[k]; config.periodoActivo = p; purchases = periodsData[p].purchases; lineasManuales = [];
        try { generateAsientoResumen(); } catch (e) { res.err.push(e.message); }
        res.asientos.push({ p, lista: (window._asientosResumen || []).map(a => ({ origen: a.origen, glosa: a.glosa, lineas: a.lineas })) });
        res.purchases.push(purchases.map(c => { const x = { ...c, condicionPago: condicionPagoDeCompra(c), cuotas: cuotasDeCompra(c), montoNetoPendiente: c.tipoDoc === '07' ? 0 : montoNetoPendienteDeCompra(c) }; delete x._grupo; return x; }));
        purchases.forEach(c => movimientosDeLineasCompra(c, p).forEach(m => res.movs.push(m)));
      }
      res.proveedores = proveedores; return res;
    }, D);
    guardar('02', o); console.log('02 ok', o.err, o.__errs);
  }
  if (etapas.includes('05')) {
    const o = await enModulo('108 05 Personal Mypecar Plus.html', async (PER) => {
      const res = { err: [], asientos: [] };
      const trab = (id, nombres, apellidos, dni, nac, cargo, ing, sueldo, hijos) => ({ id, nombres, apellidos, dni, fechaNacimiento: nac, cargo, fechaIngreso: ing, fechaCese: '', sueldoBasico: sueldo, tieneHijos: hijos, regimenLaboral: 'pequena', sistemaPension: 'ONP', estado: 'activo', puntoVenta: 'PV1' });
      trabajadores = [trab(1, 'Rosa', 'Quispe Mamani', '45678912', '1992-03-15', 'Vendedora', '2026-02-01', 1300, true), trab(2, 'Luis', 'Huamán Rojas', '41234567', '1988-07-22', 'Almacenero', '2026-02-01', 1130, false)];
      contratos = [{ id: 1, trabajadorId: 1, tipoContrato: 'plazo_fijo_mercado', fechaInicio: '2026-02-01', fechaFin: '2027-01-31', remuneracionPactada: 1300, jornada: '8 horas' }, { id: 2, trabajadorId: 2, tipoContrato: 'indefinido', fechaInicio: '2026-02-01', fechaFin: null, remuneracionPactada: 1130, jornada: '8 horas' }];
      for (let k = 0; k < 3; k++) {
        const p = PER[k]; config.periodoActivo = p; periodsData[p] = periodsData[p] || { planilla: [], planillaRxH: [] }; planillaMes = periodsData[p].planilla = periodsData[p].planilla || [];
        try { renderPlanilla(); } catch (e) { res.err.push('render ' + e.message); }
        const cap = []; const toast = window.showToast, conf = window.confirm; window.__capturaAsientos = cap; window.showToast = () => {}; window.confirm = () => true;
        try { generarAsientoPlanilla(); } catch (e) { res.err.push('gen ' + e.message); } finally { window.__capturaAsientos = null; window.showToast = toast; window.confirm = conf; }
        res.asientos.push({ p, cap });
      }
      res.trabajadores = trabajadores; res.contratos = contratos; return res;
    }, D.PER);
    guardar('05', o); console.log('05 ok', o.err, o.__errs);
  }
  if (etapas.includes('06')) {
    const o = await enModulo('108 06 Activos Fijos Mypecar Plus.html', async (PER) => {
      const res = { err: [], asientos: [] };
      activos = [
        { id: 1, nombre: 'Laptop de administración', categoria: 'computo', marca: 'Lenovo', modelo: 'ThinkPad E14', serie: 'LN-2026-0142', ubicacion: 'Oficina', cc: '94', costo: 2400, valorResidual: 0, tasaDepreciacion: 25, fechaAdquisicion: PER[0] + '-02', fechaInicioUso: PER[0] + '-02', estado: 'uso', proveedor: 'TECNOLOGIA Y SERVICIOS PERU S.A.C.', documento: 'F500-00003001' },
        { id: 2, nombre: 'Estantes metálicos del almacén', categoria: 'muebles', marca: '', modelo: '', serie: '', ubicacion: 'Almacén', cc: '95', costo: 2300, valorResidual: 0, tasaDepreciacion: 10, fechaAdquisicion: PER[0] + '-02', fechaInicioUso: PER[0] + '-02', estado: 'uso', proveedor: 'METALES DEL SUR E.I.R.L.', documento: 'F501-00003002' },
        { id: 3, nombre: 'Balanza electrónica de plataforma', categoria: 'maquinaria', marca: 'Camry', modelo: 'TCS-300', serie: 'BZ-8841', ubicacion: 'Almacén', cc: '95', costo: 1300, valorResidual: 0, tasaDepreciacion: 20, fechaAdquisicion: PER[0] + '-03', fechaInicioUso: PER[0] + '-03', estado: 'uso', proveedor: 'BALANZAS PERU S.A.C.', documento: 'F502-00003003' }];
      for (let k = 0; k < 3; k++) {
        const p = PER[k]; config.periodoActivo = p;
        const cap = []; const toast = window.showToast, conf = window.confirm; window.__capturaAsientos = cap; window.showToast = () => {}; window.confirm = () => true;
        try { generarAsientoDepreciacion(); } catch (e) { res.err.push('gen ' + e.message); } finally { window.__capturaAsientos = null; window.showToast = toast; window.confirm = conf; }
        res.asientos.push({ p, cap });
      }
      res.activos = activos; return res;
    }, D.PER);
    guardar('06', o); console.log('06 ok', o.err, o.__errs);
  }

  if (etapas.includes('03')) {
    const e01 = cargar('01'), e02 = cargar('02'), e05 = cargar('05');
    const L = (cuenta, debe, haber, cc) => ({ cuenta, cc: cc || '', debe: r2(debe), haber: r2(haber) });
    const LF = c => ({ cuenta: '421', cc: '', debe: r2(c.total), haber: 0, facturaRefSerie: c.serie, facturaRefNumero: c.numero, facturaRefRuc: c.proveedorRuc }); // la línea del pago indica QUÉ factura cancela
    const movs = []; let id = 0; const d = (k, dia) => D.PER[k] + '-' + String(Math.min(dia, 28)).padStart(2, '0');
    const M = (k, dia, tipo, categoria, concepto, lineas) => movs.push({ id: ++id, fecha: d(k, dia), tipo, categoria, concepto, lineas, moneda: 'PEN', tipoCambio: 1 });
    const debe = (asiento, cta) => { const l = (asiento.lineas || []).find(x => x.cuenta === cta); return l ? l.debe : 0; };
    for (let k = 0; k < 3; k++) {
      if (k === 0) M(0, 1, 'Ingreso', 'Capital', 'Aporte de capital de los socios para iniciar operaciones', [L('1041', 40000, 0), L('501', 0, 40000)]);
      // pagos a proveedores (cancelan la cuenta 421): servicios y activos el mismo mes; mercadería a 30 días (mes siguiente)
      e02.purchases[k].forEach(c => {
        const merc = c.cuentas.some(x => x.sujetoInventario); if (merc) return;
        const dia = Number(c.fechaEmision.slice(8)) + 3; const cat = c.cuenta === '6351' ? 'Alquiler' : (c.cuenta === '6361' ? 'Servicios' : 'Otros Egresos');
        M(k, dia, 'Egreso', cat, 'Pago de ' + c.serie + '-' + c.numero + ' a ' + c.proveedorRazonSocial, [LF(c), L('1041', 0, c.total)]);
      });
      if (k > 0) e02.purchases[k - 1].filter(c => c.cuentas.some(x => x.sujetoInventario)).forEach((c, i) => M(k, 8 + i * 2, 'Egreso', 'Otros Egresos', 'Pago de ' + c.serie + '-' + c.numero + ' a ' + c.proveedorRazonSocial + ' (crédito 30 días)', [LF(c), L('1041', 0, c.total)]));
      // planilla del mes (neto) y cargas del mes anterior (EsSalud + ONP vía PLAME)
      const pl = e05.asientos[k].cap[0].lineas; const neto = pl.find(x => x.cuenta === '411').haber;
      M(k, 28, 'Egreso', 'Planilla', 'Pago de planilla de sueldos del mes', [L('411', neto, 0), L('1041', 0, neto)]);
      if (k > 0) { const pa = e05.asientos[k - 1].cap[0].lineas; const es = pa.find(x => x.cuenta === '4031').haber, onp = pa.find(x => x.cuenta === '4032').haber;
        M(k, 11, 'Egreso', 'Tributos', 'Pago de PLAME (EsSalud y ONP) del mes anterior', [L('4031', es, 0), L('4032', onp, 0), L('1041', 0, es + onp)]); }
      M(k, 20, 'Egreso', 'Comisiones', 'Comisión de mantenimiento de cuenta bancaria', [L('6391', 18, 0, '97'), L('1041', 0, 18)]);
      // el efectivo de caja se deposita al banco, y lo cobrado por billetera digital se transfiere al banco
      const a01 = e01.asientos[k]; const efe = debe(a01, '101'), bil = debe(a01, '1052');
      const dep = Math.floor(efe * 0.8 / 100) * 100, tra = Math.floor(bil * 0.9 / 100) * 100;
      M(k, 26, 'Transferencia', 'Transferencia Interna', 'Depósito de efectivo de caja a cuenta corriente', [L('1041', dep, 0), L('101', 0, dep)]);
      M(k, 27, 'Transferencia', 'Transferencia Interna', 'Transferencia de billetera digital a cuenta corriente', [L('1041', tra, 0), L('1052', 0, tra)]);
    }
    // cobros de ventas a crédito: 03 los trae solos desde 01 (Cobranza de ventas, origenCarga 'ventas'); no entran a su asiento (ya van en el de 01)
    e01.sales.forEach((lista, k) => lista.forEach(v => (v.cobros || []).forEach(cb => { movs.push({ id: ++id, fecha: cb.fecha, tipo: 'Ingreso', categoria: 'Cobranza de ventas', concepto: `Cobro ${v.tipoDoc} ${v.serie}-${v.numero} — ${v.clienteRazonSocial} (${cb.medio})`, lineas: [L('1041', cb.monto, 0), L('121', 0, cb.monto)], moneda: 'PEN', tipoCambio: 1, origenCarga: 'ventas', origenId: `${D.PER[k]}:${v.id}:${cb.id}`, registradoPor: 'Ventas' }); })));
    // ventas al contado: 03 las puede traer solas desde 01 (opción "Ventas al contado"); tampoco entran a su asiento (ya van en el de 01)
    e01.sales.forEach((lista, k) => lista.forEach(v => { if (v.estadoCobro !== 'Cobrado') return; const cta = (v.medioCobro === 'Transferencia' || v.medioCobro === 'Tarjeta') ? '1041' : v.medioCobro === 'Billetera' ? '1052' : '101';
      movs.push({ id: ++id, fecha: v.fechaEmision, tipo: 'Ingreso', categoria: 'Ventas al contado', concepto: `Venta al contado ${v.tipoDoc} ${v.serie}-${v.numero} — ${v.clienteRazonSocial} (${v.medioCobro})`, lineas: [L(cta, v.total, 0), L('701', 0, v.baseGravada), L('40111', 0, v.igv)], moneda: 'PEN', tipoCambio: 1, origenCarga: 'ventas', origenId: `${D.PER[k]}:${v.id}:contado`, registradoPor: 'Ventas' }); }));
    const o = await enModulo('108 03 Libro de Caja y Bancos Mypecar Plus.html', async ({ PER, movs }) => {
      const res = { err: [], asientos: [] };
      for (let k = 0; k < 3; k++) {
        const p = PER[k]; config.periodoActivo = p; periodsData[p] = { movimientos: movs.filter(m => m.fecha.slice(0, 7) === p) }; movimientos = periodsData[p].movimientos;
        try { generateAsientoResumen(); } catch (e) { res.err.push(e.message); }
        const a = window._ultimoAsientoResumen; res.asientos.push({ p, lineas: a ? a.lineas : null, falt: window._faltantesDestinoUltimoResumen || null });
      }
      return res;
    }, { PER: D.PER, movs });
    o.movimientos = movs; guardar('03', o); console.log('03 ok', o.err, o.__errs, JSON.stringify(o.asientos.map(a => a.falt)));
  }

  if (etapas.includes('09')) {
    const e01 = cargar('01'), e02 = cargar('02');
    const movs = e01.movs.concat(e02.movs).sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.origen === 'compra' ? -1 : 1)).map((m, i) => ({ ...m, id: i + 1 }));
    const o = await enModulo('108 09 Inventario Mypecar Plus.html', async ({ PER, movs, productos }) => {
      const res = { err: [], corte: [] };
      config.productos = productos; config.puntosVenta = [{ codigo: 'PV1', nombre: 'Principal' }]; config.metodoValorizacion = 'PROMEDIO';
      stockMovimientos = movs.map(m => ({ ...m }));
      PER.forEach((p, k) => { const y = +p.slice(0, 4), m = +p.slice(5); const fin = p + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); const st = calcularStockActual('PROMEDIO', fin); res.corte.push({ p, fin, valor: Math.round(st.reduce((s, g) => s + g.valor, 0) * 100) / 100, items: st.map(g => ({ cod: g.productoCodigo, cant: g.cantidad, valor: g.valor, costoProm: g.costoProm })) }); });
      return res;
    }, { PER: D.PER, movs, productos: e01.productos });
    o.movs = movs; guardar('09', o); console.log('09 ok', o.err, o.__errs); o.corte.forEach(c => console.log(' ', c.p, c.valor, JSON.stringify(c.items.map(i => i.cod + ':' + i.cant))));
  }

  if (etapas.includes('04')) {
    const e01 = cargar('01'), e02 = cargar('02'), e03 = cargar('03'), e05 = cargar('05'), e06 = cargar('06'), e09 = cargar('09');
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
    const fin = p => p + '-' + String(new Date(+p.slice(0, 4), +p.slice(5), 0).getDate()).padStart(2, '0');
    const base = [];
    for (let k = 0; k < 3; k++) {
      const p = D.PER[k]; const lab = '__L' + k + '__';
      base.push({ k, origen: 'Resumen Ventas', fecha: fin(p), glosa: `Por el resumen del Registro de Ventas del periodo ${lab}`, lineas: e01.asientos[k].lineas });
      e02.asientos[k].lista.forEach(a => base.push({ k, origen: a.origen, fecha: fin(p), glosa: a.glosa.replace(/periodo .*$/, 'periodo ' + lab), lineas: a.lineas }));
      base.push({ k, origen: 'Caja y Bancos', fecha: fin(p), glosa: `Por el resumen del Libro de Caja y Bancos del periodo ${lab}`, lineas: e03.asientos[k].lineas });
      e05.asientos[k].cap.forEach(c => base.push({ k, origen: c.origen, fecha: fin(p), glosa: c.glosa.replace(/de [A-Za-zé]+ 2026$/, 'de ' + lab), lineas: c.lineas }));
      e06.asientos[k].cap.forEach(c => base.push({ k, origen: c.origen, fecha: fin(p), glosa: c.glosa.replace(/de [A-Za-zé]+ 2026$/, 'de ' + lab), lineas: c.lineas }));
    }
    const o = await enModulo('108 04 Libro Diario Mypecar Plus.html', async ({ PER, base, saldos }) => {
      const res = { err: [], msgs: [], asientos: [], exist: null };
      const toast = window.showToast; window.showToast = (m, t) => { res.msgs.push((t || '') + ':' + m); }; window.confirm = () => true;
      const sel = document.getElementById('alm-cuenta-existencia'); res.opts = sel ? [...sel.options].map(o => o.value).slice(0, 8) : null;
      existenciasPorPeriodo = {};
      for (let k = 0; k < 3; k++) {
        const p = PER[k]; config.periodoActivo = p; periodsData[p] = { asientos: [] }; asientos = periodsData[p].asientos;
        base.filter(b => b.k === k).forEach((b, i) => asientos.push({ id: i + 1, numero: i + 1, fecha: b.fecha, glosa: b.glosa.replace('__L' + k + '__', formatPeriodoLabel(p)), origen: b.origen, lineas: b.lineas.map(l => ({ cuenta: l.cuenta, cc: l.cc || '', debe: l.debe, haber: l.haber })) }));
        document.getElementById('alm-saldo-final').value = saldos[k]; if (sel) sel.value = sel.options[0].value;
        try { await generarAsientoCierreExistencias(); } catch (e) { res.err.push('cierre ' + p + ' ' + e.message); }
        res.asientos.push({ p, lista: asientos.map(a => ({ numero: a.numero, fecha: a.fecha, glosa: a.glosa, origen: a.origen, lineas: a.lineas })) });
      }
      res.exist = existenciasPorPeriodo; res.config = { destinos: config.destinosPorCuenta ? Object.keys(config.destinosPorCuenta).length : null };
      return res;
    }, { PER: D.PER, base, saldos: e09.corte.map(c => c.valor) });
    guardar('04', o); console.log('04', o.err, o.__errs, o.opts); console.log(o.msgs.join('\n'));
    o.asientos.forEach(a => { console.log(a.p, a.lista.length); const c = a.lista[a.lista.length - 1]; console.log('  último:', c.origen, c.glosa); c.lineas.forEach(l => console.log('     ', l.cuenta, l.cc, l.debe, l.haber)); });
  }
})();
