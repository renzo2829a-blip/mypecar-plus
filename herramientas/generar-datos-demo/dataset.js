// Empresa ficticia coherente: comercializadora de abarrotes. Todo sale de UNA sola fuente (productos, precios, cantidades).
// 3 meses (k=0,1,2). Los módulos reales calculan después sus propios asientos con estos datos.
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
function rucValido(pref10) { const w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < 10; i++) s += (+pref10[i]) * w[i]; const d = (11 - (s % 11)) % 10; return pref10 + d; }
const PER = ['2026-10', '2026-11', '2026-12'];
const PRODUCTOS = [
  { codigo: 'ARR50', nombre: 'Arroz extra 50 kg', unidad: 'SAC', costo: 118.00, stockMinimo: 10, mov: { c: [60, 40, 45], v: [38, 44, 48] } },
  { codigo: 'ACE12', nombre: 'Aceite vegetal caja 12 L', unidad: 'CAJ', costo: 86.00, stockMinimo: 10, mov: { c: [50, 30, 35], v: [30, 34, 38] } },
  { codigo: 'AZU50', nombre: 'Azúcar rubia 50 kg', unidad: 'SAC', costo: 132.00, stockMinimo: 15, mov: { c: [40, 25, 30], v: [24, 27, 30] } },
  { codigo: 'FID20', nombre: 'Fideos tallarín 20 kg', unidad: 'BLS', costo: 54.00, stockMinimo: 10, mov: { c: [45, 30, 30], v: [28, 30, 32] } },
  { codigo: 'LEC48', nombre: 'Leche evaporada caja 48 un', unidad: 'CAJ', costo: 138.00, stockMinimo: 8, mov: { c: [30, 20, 25], v: [18, 20, 22] } },
].map(p => {
  // compras = ventas + variación del stock objetivo (así el stock nunca es negativo y baja despacio hasta cerca del mínimo)
  const fin = [p.stockMinimo + 6, p.stockMinimo + 5, p.codigo === 'AZU50' ? p.stockMinimo - 2 : p.stockMinimo + 3];
  p.mov.c = [0, 1, 2].map(k => p.mov.v[k] + fin[k] - (k === 0 ? 0 : fin[k - 1]));
  p.stockFin = fin;
  return { ...p, precio: r2(p.costo * 1.45) };
});
const CLIENTES = [
  { ruc: rucValido('2051234567'), razonSocial: 'BODEGA SAN MARTIN E.I.R.L.', cuentaDefault: '701' },
  { ruc: rucValido('2060123456'), razonSocial: 'MINIMARKET LOS ANDES S.A.C.', cuentaDefault: '701' },
  { ruc: rucValido('2048765432'), razonSocial: 'RESTAURANT EL SABOR NORTEÑO S.A.C.', cuentaDefault: '701' },
  { ruc: rucValido('2055566677'), razonSocial: 'COMERCIAL FAMILIA RAMOS E.I.R.L.', cuentaDefault: '701' },
];
const PROVEEDORES = [
  { ruc: rucValido('2010011122'), razonSocial: 'MOLINOS DEL NORTE S.A.', nombreComercial: 'Molinos del Norte', cuentaDefault: '6011' },
  { ruc: rucValido('2050099988'), razonSocial: 'AGROINDUSTRIAS COSTA VERDE S.A.C.', nombreComercial: 'Costa Verde', cuentaDefault: '6011' },
  { ruc: rucValido('2060455544'), razonSocial: 'LACTEOS ANDINOS DISTRIBUIDORA S.A.C.', nombreComercial: 'Lácteos Andinos', cuentaDefault: '6011' },
  { ruc: rucValido('2060777333'), razonSocial: 'INMOBILIARIA PLAZA CENTRAL S.A.C.', nombreComercial: 'Inmobiliaria Plaza', cuentaDefault: '6351' },
  { ruc: rucValido('2010233344'), razonSocial: 'ELECTRO LIMA SUR S.A.A.', nombreComercial: 'Electro Lima Sur', cuentaDefault: '6361' },
  { ruc: rucValido('2060888111'), razonSocial: 'ESTUDIO CONTABLE VEGA Y ASOCIADOS S.A.C.', nombreComercial: 'Estudio Vega', cuentaDefault: '6321' },
];
const ACTIVOS_PROV = [
  { ruc: rucValido('2060311122'), razonSocial: 'TECNOLOGIA Y SERVICIOS PERU S.A.C.', nombreComercial: 'TecnoPerú', cuentaDefault: '336' },
  { ruc: rucValido('2050422233'), razonSocial: 'METALES DEL SUR E.I.R.L.', nombreComercial: 'Metales del Sur', cuentaDefault: '335' },
  { ruc: rucValido('2060533344'), razonSocial: 'BALANZAS PERU S.A.C.', nombreComercial: 'Balanzas Perú', cuentaDefault: '333' },
];
// ventas por producto y mes ya vienen en PRODUCTOS[].mov.v ; se reparten así (porcentaje por cliente mayorista; el resto = boletas de mostrador)
const REPARTO = [ { cli: 0, pct: 0.25, credito: true }, { cli: 1, pct: 0.22, credito: true }, { cli: 2, pct: 0.15, credito: false }, { cli: 3, pct: 0.13, credito: true } ];
function construir() {
  const d = (k, dia) => PER[k] + '-' + String(dia).padStart(2, '0');
  const salesPorMes = [[], [], []], purchasesPorMes = [[], [], []];
  let idV = [0, 0, 0], idC = [0, 0, 0];
  // ---------------- compras de mercadería (3 facturas por mes) + servicios
  const prov = PROVEEDORES;
  for (let k = 0; k < 3; k++) {
    const grupos = [ { p: 0, items: ['ARR50', 'AZU50'], dia: 1 }, { p: 1, items: ['ACE12', 'FID20'], dia: 2 }, { p: 2, items: ['LEC48'], dia: 3 } ];
    grupos.forEach((g, gi) => {
      const lineas = g.items.map(cod => { const pr = PRODUCTOS.find(x => x.codigo === cod); const cant = pr.mov.c[k]; return { cuenta: '6011', monto: r2(cant * pr.costo), sujetoInventario: true, productoCodigo: cod, productoNombre: pr.nombre, unidad: pr.unidad, cantidad: cant }; });
      const base = r2(lineas.reduce((s, l) => s + l.monto, 0)), igv = r2(base * 0.18);
      idC[k]++; purchasesPorMes[k].push({ id: idC[k], fechaEmision: d(k, g.dia), fechaVencimiento: d(k, g.dia + 1 > 28 ? 28 : g.dia), tipoDoc: '01', serie: 'F' + String(100 + g.p * 7 + 1), numero: String(1000 + k * 10 + gi + 1).padStart(8, '0'), proveedorRuc: prov[g.p].ruc, proveedorRazonSocial: prov[g.p].razonSocial, concepto: 'Compra de mercadería: ' + g.items.map(c => PRODUCTOS.find(x => x.codigo === c).nombre).join(', '), baseGravada: base, igv, baseNoGravada: 0, isc: 0, otros: 0, total: r2(base + igv), moneda: 'PEN', tipoCambio: 1, cuenta: '6011', cuentas: lineas, puntoVenta: 'PV1', estadoPago: k < 2 ? 'Pagado' : 'Pendiente', medioPago: k < 2 ? 'Transferencia' : '', _grupo: 'merc' });
    });
    if (k === 0) [ { cta: '336', c: 'Compra de laptop para administración', base: 2400, dia: 2, p: 0 }, { cta: '335', c: 'Compra de estantes metálicos para el almacén', base: 2300, dia: 2, p: 1 }, { cta: '333', c: 'Compra de balanza electrónica de plataforma', base: 1300, dia: 3, p: 2 } ].forEach((s, si) => {
      const igv = r2(s.base * 0.18); idC[k]++;
      purchasesPorMes[k].push({ id: idC[k], fechaEmision: d(k, s.dia), fechaVencimiento: d(k, s.dia), tipoDoc: '01', serie: 'F' + String(500 + s.p), numero: String(3000 + si + 1).padStart(8, '0'), proveedorRuc: ACTIVOS_PROV[s.p].ruc, proveedorRazonSocial: ACTIVOS_PROV[s.p].razonSocial, concepto: s.c, baseGravada: s.base, igv, baseNoGravada: 0, isc: 0, otros: 0, total: r2(s.base + igv), moneda: 'PEN', tipoCambio: 1, cuenta: s.cta, cuentas: [{ cuenta: s.cta, monto: s.base }], puntoVenta: 'PV1', estadoPago: 'Pagado', medioPago: 'Transferencia', _grupo: 'activo' });
    });
    const serv = [ { p: 3, cta: '6351', c: 'Alquiler del local comercial', base: 1800, dia: 2 }, { p: 4, cta: '6361', c: 'Servicio de energía eléctrica', base: r2(310 + k * 14), dia: 8 }, { p: 5, cta: '6321', c: 'Honorarios de contabilidad', base: 450, dia: 12 } ];
    serv.forEach((s, si) => {
      const igv = r2(s.base * 0.18);
      idC[k]++; purchasesPorMes[k].push({ id: idC[k], fechaEmision: d(k, s.dia), fechaVencimiento: d(k, s.dia), tipoDoc: '01', serie: 'F' + String(300 + s.p), numero: String(2000 + k * 10 + si + 1).padStart(8, '0'), proveedorRuc: prov[s.p].ruc, proveedorRazonSocial: prov[s.p].razonSocial, concepto: s.c, baseGravada: s.base, igv, baseNoGravada: 0, isc: 0, otros: 0, total: r2(s.base + igv), moneda: 'PEN', tipoCambio: 1, cuenta: s.cta, cuentas: [{ cuenta: s.cta, monto: s.base }], puntoVenta: 'PV1', estadoPago: 'Pagado', medioPago: 'Transferencia', _grupo: 'serv' });
    });
  }
  // ---------------- ventas: facturas a mayoristas + boletas de mostrador (cantidades salen de PRODUCTOS[].mov.v)
  for (let k = 0; k < 3; k++) {
    const venta = (cli, tipo, dia, items, credito, medio) => {
      idV[k]++; const base = r2(items.reduce((s, it) => s + it.subtotal, 0)), igv = r2(base * 0.18);
      const esBol = tipo === '03';
      return { id: idV[k], fechaEmision: d(k, dia), fechaVencimiento: credito ? d(k, Math.min(28, dia)) : d(k, dia), tipoDoc: tipo, serie: esBol ? 'B001' : 'F001', numero: String(esBol ? 100 + k * 40 + idV[k] : 40 + k * 20 + idV[k]).padStart(8, '0'), tipoVenta: 'TIENDA', puntoVenta: 'PV1', clienteRuc: esBol ? '' : CLIENTES[cli].ruc, clienteRazonSocial: esBol ? 'PÚBLICO EN GENERAL' : CLIENTES[cli].razonSocial, concepto: 'Venta de mercadería: ' + items.map(i => i.productoNombre).join(', '), baseGravada: base, igv, baseNoGravada: 0, isc: 0, otros: 0, total: r2(base + igv), moneda: 'PEN', tipoCambio: 1, cuenta: '701', estadoCobro: credito ? 'Pendiente' : 'Cobrado', medioCobro: credito ? '' : medio, detalleItems: items, _credito: credito };
    };
    const itm = (cod, cant) => { const p = PRODUCTOS.find(x => x.codigo === cod); return { productoCodigo: cod, productoNombre: p.nombre, unidad: p.unidad, cantidad: cant, precioUnitario: p.precio, subtotal: r2(cant * p.precio) }; };
    const restante = {}; PRODUCTOS.forEach(p => restante[p.codigo] = p.mov.v[k]);
    const dias = [4, 7, 11, 14];
    REPARTO.forEach((rp, i) => { // factura a cada mayorista con su % de cada producto
      const items = []; PRODUCTOS.forEach(p => { const q = Math.floor(p.mov.v[k] * rp.pct); if (q > 0) { items.push(itm(p.codigo, q)); restante[p.codigo] -= q; } });
      salesPorMes[k].push(venta(rp.cli, '01', dias[i] + k, items, rp.credito, 'Transferencia'));
    });
    // lo que queda se vende en boletas de mostrador (varias, en distintos días y medios)
    const medios = ['Efectivo', 'Billetera', 'Efectivo', 'Transferencia', 'Efectivo', 'Billetera'];
    const dB = [5, 8, 12, 16, 20, 24]; const prods = PRODUCTOS.filter(p => restante[p.codigo] > 0);
    prods.forEach((p, pi) => { // reparte la cantidad restante de cada producto en boletas
      const q = restante[p.codigo]; const partes = 3; let resto = q;
      for (let j = 0; j < partes; j++) { const c = j === partes - 1 ? resto : Math.max(1, Math.round(q / partes)); resto -= c; if (c <= 0) continue;
        const dia = dB[(pi + j * 2) % dB.length]; const ex = salesPorMes[k].find(x => x.tipoDoc === '03' && x.fechaEmision === d(k, dia) && x._rk === pi % 2);
        if (ex) { ex.detalleItems.push(itm(p.codigo, c)); } else { const b = venta(0, '03', dia, [itm(p.codigo, c)], false, medios[(pi + j) % medios.length]); b._rk = pi % 2; salesPorMes[k].push(b); }
      }
    });
    // recalcula totales de boletas con varios ítems
    salesPorMes[k].filter(x => x.tipoDoc === '03').forEach(b => { b.baseGravada = r2(b.detalleItems.reduce((s, it) => s + it.subtotal, 0)); b.igv = r2(b.baseGravada * 0.18); b.total = r2(b.baseGravada + b.igv); b.concepto = 'Venta de mercadería al por menor'; delete b._rk; });
    salesPorMes[k].sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision) || a.tipoDoc.localeCompare(b.tipoDoc));
    salesPorMes[k].forEach((v, i) => { v.id = i + 1; });
  }
  return { PER, PRODUCTOS, CLIENTES, PROVEEDORES, ACTIVOS_PROV, salesPorMes, purchasesPorMes };
}
module.exports = { construir, r2, rucValido, PER, PRODUCTOS, CLIENTES, PROVEEDORES, ACTIVOS_PROV };
if (require.main === module) {
  const D = construir();
  for (let k = 0; k < 3; k++) {
    const V = D.salesPorMes[k], C = D.purchasesPorMes[k];
    console.log(D.PER[k], 'ventas', V.length, 'base', r2(V.reduce((s, x) => s + x.baseGravada, 0)), 'total', r2(V.reduce((s, x) => s + x.total, 0)), '| compras', C.length, 'base', r2(C.reduce((s, x) => s + x.baseGravada, 0)), '| merc', r2(C.filter(x => x._grupo === 'merc').reduce((s, x) => s + x.baseGravada, 0)));
    const out = {}; PRODUCTOS.forEach(p => out[p.codigo] = 0); V.forEach(v => v.detalleItems.forEach(i => out[i.productoCodigo] += i.cantidad));
    console.log('   unidades vendidas', JSON.stringify(out), 'esperado', JSON.stringify(Object.fromEntries(PRODUCTOS.map(p => [p.codigo, p.mov.v[k]]))));
  }
}
