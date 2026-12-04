// Supabase FALSO, en memoria, para las pruebas automáticas de MYPECAR PLUS.
//
// Las apps usan la librería real de Supabase; este archivo responde las llamadas HTTP que esa
// librería hace (auth, tablas, funciones RPC y funciones del servidor) como si fuera Supabase.
// Así se prueba el sistema completo sin tocar NUNCA la base de datos real de los clientes.
'use strict';

const USUARIO = {
  id: 'aaaaaaaa-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'prueba@mypecar.test',
  email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: { provider: 'email' },
  user_metadata: { nombre: 'Usuario de Prueba' },
  created_at: '2026-01-01T00:00:00Z'
};

const EMPRESA_A = 'eeeeeeee-0000-4000-8000-00000000000a';
const EMPRESA_B = 'eeeeeeee-0000-4000-8000-00000000000b';

function crearBase() {
  return {
    empresas: [
      { id: EMPRESA_A, ruc: '20999999901', razon_social: 'EMPRESA PRUEBA ALFA S.A.C.', nombre_comercial: 'ALFA PRUEBA', estado: 'autorizada', reinicio_pendiente_revision: false, vence_en: '2099-12-31', gracia_dias: 15, periodo_pago: 'anual', plan_nombre: 'Completo', creado_por: USUARIO.id },
      { id: EMPRESA_B, ruc: '20999999902', razon_social: 'EMPRESA PRUEBA BETA S.A.C.', nombre_comercial: 'BETA PRUEBA', estado: 'autorizada', reinicio_pendiente_revision: false, vence_en: '2099-12-31', gracia_dias: 15, periodo_pago: 'anual', plan_nombre: 'Completo', creado_por: USUARIO.id }
    ],
    empresa_usuarios: [
      { empresa_id: EMPRESA_A, user_id: USUARIO.id, rol: 'owner', apps_permitidas: null },
      { empresa_id: EMPRESA_B, user_id: USUARIO.id, rol: 'owner', apps_permitidas: null }
    ],
    invitaciones_pendientes: [],
    app_version_minima: [{ id: 1, version_minima: '2000-01-01', mensaje: null }],
    app_config: []
  };
}

// ---------------------------------------------------------------- utilidades PostgREST
function valorFiltro(txt) {
  if (txt === 'null') return null;
  if (txt === 'true') return true;
  if (txt === 'false') return false;
  return decodeURIComponent(txt);
}
function cumple(fila, col, expr) {
  const i = expr.indexOf('.');
  const op = expr.slice(0, i), arg = expr.slice(i + 1);
  const v = fila[col];
  switch (op) {
    case 'eq': return String(v) === String(valorFiltro(arg));
    case 'neq': return String(v) !== String(valorFiltro(arg));
    case 'is': return arg === 'null' ? v == null : String(v) === arg;
    case 'in': {
      const lista = arg.replace(/^\(|\)$/g, '').split(',').map(s => s.replace(/^"|"$/g, ''));
      return lista.includes(String(v));
    }
    case 'like': case 'ilike': {
      const re = new RegExp('^' + decodeURIComponent(arg).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[*%]/g, '.*') + '$', op === 'ilike' ? 'i' : '');
      return re.test(String(v == null ? '' : v));
    }
    case 'gt': return v > valorFiltro(arg);
    case 'gte': return v >= valorFiltro(arg);
    case 'lt': return v < valorFiltro(arg);
    case 'lte': return v <= valorFiltro(arg);
    default: return true;
  }
}
const RESERVADOS = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
function filtrar(filas, params) {
  let res = filas.slice();
  for (const [k, v] of params) {
    if (RESERVADOS.has(k)) continue;
    if (k === 'or' || k === 'and') continue; // no se usan en las rutas probadas
    res = res.filter(f => cumple(f, k, v));
  }
  const order = params.get('order');
  if (order) {
    const [col, dir] = order.split('.');
    res.sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'desc' ? -1 : 1));
  }
  const limit = params.get('limit');
  if (limit) res = res.slice(0, Number(limit));
  return res;
}
function proyectar(filas, select) {
  if (!select || select === '*') return filas.map(f => ({ ...f }));
  const cols = select.split(',').map(s => s.trim()).filter(Boolean);
  return filas.map(f => { const o = {}; cols.forEach(c => { const n = c.split(':').pop(); o[n] = f[n] === undefined ? null : f[n]; }); return o; });
}
function clavesDe(tabla) {
  if (tabla === 'app_config') return ['empresa_id', 'app', 'clave'];
  if (tabla === 'empresa_usuarios') return ['empresa_id', 'user_id'];
  return ['id'];
}

class SupabaseFalso {
  constructor() { this.db = crearBase(); this.llamadas = []; this.rpcs = {}; }

  // Permite a una prueba cambiar la respuesta de una función RPC.
  definirRpc(nombre, fn) { this.rpcs[nombre] = fn; }

  sesion() {
    return {
      access_token: 'token-de-prueba', token_type: 'bearer', expires_in: 315360000,
      expires_at: Math.floor(Date.now() / 1000) + 315360000, refresh_token: 'refresh-de-prueba', user: USUARIO
    };
  }

  responder(metodo, url, cuerpoTexto, headers) {
    const u = new URL(url);
    const ruta = u.pathname;
    this.llamadas.push({ metodo, ruta, query: u.search });
    let cuerpo = null;
    try { cuerpo = cuerpoTexto ? JSON.parse(cuerpoTexto) : null; } catch (e) { cuerpo = null; }

    // ------------------------------------------------ auth
    if (ruta.startsWith('/auth/v1/')) {
      if (ruta === '/auth/v1/user') return { status: 200, json: USUARIO };
      if (ruta === '/auth/v1/token') return { status: 200, json: this.sesion() };
      if (ruta === '/auth/v1/logout') return { status: 204, json: null };
      if (ruta === '/auth/v1/otp' || ruta === '/auth/v1/signup') return { status: 200, json: {} };
      return { status: 200, json: {} };
    }
    // ------------------------------------------------ funciones del servidor
    if (ruta.startsWith('/functions/v1/')) {
      const nombre = ruta.split('/').pop();
      if (nombre === 'tipo-cambio') return { status: 200, json: { compra: 3.7, venta: 3.71, fecha: '2026-12-01' } };
      return { status: 200, json: { ok: true } };
    }
    // ------------------------------------------------ RPC
    if (ruta.startsWith('/rest/v1/rpc/')) {
      const nombre = ruta.split('/').pop();
      if (this.rpcs[nombre]) return { status: 200, json: this.rpcs[nombre](cuerpo || {}, this) };
      const porDefecto = {
        usuario_tiene_acceso_app: true,
        soy_owner_de_empresa: true,
        leer_catalogo_maestro_diario: null,
        nombres_miembros_empresa: [],
        listar_miembros_empresa: [],
        guardar_mi_nombre: true
      };
      return { status: 200, json: nombre in porDefecto ? porDefecto[nombre] : null };
    }
    // ------------------------------------------------ tablas
    if (ruta.startsWith('/rest/v1/')) {
      const tabla = ruta.slice('/rest/v1/'.length);
      if (!this.db[tabla]) this.db[tabla] = [];
      const filas = this.db[tabla];
      const params = u.searchParams;
      const unObjeto = /vnd\.pgrst\.object/.test(headers['accept'] || '');
      const prefer = headers['prefer'] || '';
      const conRepresentacion = /return=representation/.test(prefer);

      if (metodo === 'GET' || metodo === 'HEAD') {
        const res = proyectar(filtrar(filas, params), params.get('select'));
        if (unObjeto) {
          if (res.length !== 1) return { status: 406, json: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `The result contains ${res.length} rows` } };
          return { status: 200, json: res[0] };
        }
        return { status: 200, json: res, headers: { 'content-range': `0-${Math.max(res.length - 1, 0)}/${res.length}` } };
      }
      if (metodo === 'POST') {
        const nuevas = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
        const upsert = /resolution=merge-duplicates/.test(prefer);
        const conflicto = (params.get('on_conflict') || clavesDe(tabla).join(',')).split(',');
        const ahora = new Date().toISOString();
        const resultado = [];
        for (const n of nuevas) {
          const fila = { ...n };
          if (tabla === 'app_config') { fila.actualizado_en = ahora; if (!fila.actualizado_por) fila.actualizado_por = USUARIO.id; }
          const idx = upsert ? filas.findIndex(f => conflicto.every(c => String(f[c]) === String(fila[c]))) : -1;
          if (idx >= 0) filas[idx] = { ...filas[idx], ...fila }; else filas.push(fila);
          resultado.push(idx >= 0 ? filas[idx] : fila);
        }
        const json = conRepresentacion ? proyectar(resultado, params.get('select')) : null;
        if (unObjeto && json) return { status: 201, json: json[0] };
        return { status: 201, json };
      }
      if (metodo === 'PATCH') {
        const afectadas = filtrar(filas, params);
        afectadas.forEach(f => Object.assign(f, cuerpo || {}, tabla === 'app_config' ? { actualizado_en: new Date().toISOString() } : {}));
        const json = conRepresentacion ? proyectar(afectadas, params.get('select')) : null;
        if (unObjeto && json) return { status: 200, json: json[0] || null };
        return { status: 200, json };
      }
      if (metodo === 'DELETE') {
        const borrar = new Set(filtrar(filas, params));
        this.db[tabla] = filas.filter(f => !borrar.has(f));
        return { status: 200, json: conRepresentacion ? [...borrar] : null };
      }
    }
    return { status: 404, json: { message: 'ruta no simulada: ' + ruta } };
  }
}

module.exports = { SupabaseFalso, USUARIO, EMPRESA_A, EMPRESA_B };
