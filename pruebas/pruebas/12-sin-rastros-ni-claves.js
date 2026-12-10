'use strict';
// Revisión de los archivos que se publican (no abre navegador):
//  1) ningún archivo lleva el nombre de otra empresa (H-02: el rastro de "PIOS CHICKEN" en las exportaciones);
//  2) ningún archivo lleva claves privadas (regla del proyecto: en el frontend solo va la clave sb_publishable_…).
const fs = require('fs');
const path = require('path');
const { afirmar } = require('./comun');

const RAIZ = path.resolve(__dirname, '..', '..');
const EXT = /\.(html|js|json|webmanifest)$/i; // solo código y datos que se publican (los .md son notas internas)
const SALTAR = new Set(['node_modules', 'dist', 'pruebas', '.git', '.github']);

function archivos(dir, salida = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SALTAR.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) archivos(p, salida);
    else if (EXT.test(e.name)) salida.push(p);
  }
  return salida;
}

// Los comentarios del código pueden recordar la historia del proyecto; lo que importa es lo que ve el cliente.
const ES_COMENTARIO = /^\s*(\/\/|\/\*|\*|<!--)/;

function buscar(regex) {
  const hallazgos = [];
  for (const f of archivos(RAIZ)) {
    const lineas = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    lineas.forEach((l, i) => { if (!ES_COMENTARIO.test(l) && regex.test(l)) hallazgos.push(`${path.relative(RAIZ, f)}:${i + 1}`); });
  }
  return hallazgos;
}

module.exports = [
  {
    nombre: 'Los archivos publicados no llevan el nombre de otra empresa (PIOS CHICKEN)',
    limite: 30,
    async correr() {
      const h = buscar(/pios?\s*chicken|p[ií]o\s*chicken/i);
      afirmar(h.length === 0, 'Quedó el nombre de otra empresa en:\n' + h.slice(0, 8).join('\n'));
    }
  },
  {
    nombre: 'Los archivos publicados no llevan claves privadas (service_role, sb_secret_)',
    limite: 30,
    async correr() {
      const h = buscar(/service_role|sb_secret_|-----BEGIN [A-Z ]*PRIVATE KEY-----/);
      afirmar(h.length === 0, 'Posible clave privada en:\n' + h.slice(0, 8).join('\n'));
    }
  }
];
