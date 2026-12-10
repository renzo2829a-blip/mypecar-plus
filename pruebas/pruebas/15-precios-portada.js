'use strict';
// Precios de la portada: el plan Estudio contable va por tramos de cartera, con IGV incluido (18%),
// y ya no dice «sin costos de instalación» porque la puesta en marcha es opcional y se cobra.
const fs = require('fs');
const path = require('path');
const { RAIZ_SITIO } = require('../entorno');
const { afirmar } = require('./comun');

const IGV = 1.18;
const fmt = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Tramos de la propuesta 133 (precios sin IGV): mensual; el anual equivale a 10 meses.
const TRAMOS = [['1 a 5', 175], ['6 a 15', 320], ['16 a 30', 460], ['31 a 50', 620]];

module.exports = [{
  nombre: 'Portada: el plan Estudio contable muestra los tramos con IGV incluido y la puesta en marcha opcional',
  async correr() {
    const html = fs.readFileSync(path.join(RAIZ_SITIO, 'index.html'), 'utf8');
    const texto = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    afirmar(!/sin costos de instalación/i.test(texto), 'La portada todavía dice «sin costos de instalación»');
    afirmar(/Puesta en marcha opcional/i.test(texto), 'Falta mencionar la puesta en marcha opcional');
    afirmar(!/S\/ 236\b/.test(texto) && !/47\.20/.test(texto), 'Quedó el precio anterior del Estudio contable (S/ 236)');
    const [, base] = TRAMOS[0];
    afirmar(texto.includes('S/ ' + fmt(base * IGV)) && texto.includes('S/ ' + fmt(base * IGV / 5)), 'Falta el precio de entrada con IGV (S/ 206.50, S/ 41.30 por empresa)');
    afirmar(texto.includes('S/ 175.00 + S/ 31.50 de IGV'), 'Falta el desglose de IGV del tramo de entrada');
    TRAMOS.slice(1).forEach(([nombre, sinIgv]) => {
      afirmar(new RegExp(nombre + ' empresas: S/ ' + fmt(sinIgv * IGV).replace('.', '\\.') + ' al mes').test(texto), 'Falta el tramo ' + nombre + ' con IGV (S/ ' + fmt(sinIgv * IGV) + ')');
    });
    afirmar(texto.includes('S/ 2,832 al año') && texto.includes('S/ 2,065 al año'), 'Faltan los precios anuales (ilimitado S/ 2,832; 1 a 5 empresas S/ 2,065)');
    afirmar(texto.includes('S/ 295 por empresa'), 'Falta el precio de la puesta en marcha (S/ 295 con IGV)');
    // Los planes de un solo negocio no cambian.
    afirmar(/S\/ 59\b/.test(texto) && /S\/ 590\b/.test(texto), 'Cambiaron los precios Mensual o Anual, y no debían');
  }
}];
