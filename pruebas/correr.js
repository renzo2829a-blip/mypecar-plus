// Corre todas las pruebas automáticas de MYPECAR PLUS y termina con código 1 si alguna falla.
// GitHub Actions corre este archivo ANTES de publicar: si algo falla, no se publica.
//
// Uso local:  cd pruebas && npm install && (cd .. && ./build.sh) && node correr.js
//             node correr.js modulos      ← corre solo las pruebas cuyo nombre contiene "modulos"
'use strict';

const { iniciarServidor, iniciarNavegador } = require('./entorno');

const PRUEBAS = [
  ...require('./pruebas/01-modulos-abren'),
  ...require('./pruebas/02-ingreso'),
  ...require('./pruebas/03-cambio-de-empresa'),
  ...require('./pruebas/04-venta-llega-al-diario'),
  ...require('./pruebas/05-vistas-y-tablero'),
  ...require('./pruebas/06-avisos'),
  ...require('./pruebas/07-plame'),
  ...require('./pruebas/08-ficha-trabajador'),
  ...require('./pruebas/09-reportes-un-solo-lugar'),
  ...require('./pruebas/10-mi-empresa'),
  ...require('./pruebas/11-lista-de-cierre'),
  ...require('./pruebas/12-sin-rastros-ni-claves'),
  ...require('./pruebas/13-celular-sin-errores'),
  ...require('./pruebas/14-afpnet'),
  ...require('./pruebas/15-precios-portada'),
  ...require('./pruebas/16-celular-menu-encabezado'),
  ...require('./pruebas/17-inicio-celular'),
  ...require('./pruebas/18-admin-correo-clave'),
  ...require('./pruebas/19-honorarios-a-bandeja')
];

(async () => {
  const filtro = process.argv[2] || '';
  const lista = PRUEBAS.filter(p => p.nombre.toLowerCase().includes(filtro.toLowerCase()));
  const { srv, base } = await iniciarServidor();
  const navegador = await iniciarNavegador();
  let fallidas = 0;
  const inicio = Date.now();
  console.log(`\nMYPECAR PLUS — ${lista.length} pruebas automáticas (Supabase falso, nunca toca la base real)\n`);
  for (const prueba of lista) {
    const t0 = Date.now();
    try {
      await Promise.race([
        prueba.correr({ navegador, base }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('tardó más de ' + (prueba.limite || 90) + ' s')), (prueba.limite || 90) * 1000))
      ]);
      console.log(`  ✔ ${prueba.nombre}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    } catch (e) {
      fallidas++;
      console.log(`  ✘ ${prueba.nombre}\n      ${String(e && e.message || e).split('\n').join('\n      ')}`);
    }
  }
  await navegador.close();
  srv.close();
  console.log(`\n${lista.length - fallidas} de ${lista.length} pruebas pasaron en ${((Date.now() - inicio) / 1000).toFixed(0)} s.`);
  if (fallidas) { console.log(`\n${fallidas} prueba(s) fallaron: NO se debe publicar.\n`); process.exit(1); }
  console.log('Todo en orden.\n');
})().catch((e) => { console.error('Error del banco de pruebas:', e); process.exit(1); });
