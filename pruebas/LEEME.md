# Pruebas automáticas de MYPECAR PLUS

Cada vez que se sube un cambio a `main`, GitHub Actions corre estas pruebas **antes** de publicar en
mypecar.net.pe. Si una falla, la publicación no ocurre y el sitio sigue con la versión anterior.

Las pruebas usan un **Supabase falso en memoria** (`supabase-falso.js`) con dos empresas de prueba
(ALFA y BETA). Nunca se conectan a la base de datos real: cualquier llamada a `*.supabase.co` se
responde dentro de la prueba y cualquier otra dirección externa se bloquea.

## Qué se prueba

| Archivo | Qué comprueba |
| --- | --- |
| `pruebas/01-modulos-abren.js` | Los 10 módulos abren, pasan el control de acceso, muestran la empresa activa y no tienen errores de JavaScript |
| `pruebas/02-ingreso.js` | Sin sesión se pide ingresar; el ingreso con contraseña y la elección de empresa funcionan; una empresa no autorizada o un usuario sin permiso quedan bloqueados |
| `pruebas/03-cambio-de-empresa.js` | Los datos y el encabezado de dos empresas no se mezclan (en pantalla ni en la nube); con dos módulos abiertos, cambiar de empresa en uno actualiza el otro |
| `pruebas/04-venta-llega-al-diario.js` | Una venta registrada en 01 llega a "Asientos por recibir" del 04, se registra y el asiento cuadra |
| `pruebas/05-vistas-y-tablero.js` | El tablero de inicio calcula bien las seis cifras del mes; las vistas Dueño/Asistente/Contador ordenan módulos y pestañas sin bloquear nada, y sin vista elegida se ve todo |
| `pruebas/06-avisos.js` | No queda ningún alert() del navegador; el aviso propio se ve en la página, no la congela, muestra uno tras otro y se cierra con Entendido, Enter o Esc |
| `pruebas/07-plame.js` | Los archivos .rem, .jor y .4ta para el PDT PLAME salen con la forma oficial (nombres 0601AAAAMMRUC, separador \|, fechas dd/mm/aaaa, 2 decimales) y se descargan desde 05 Personal con la planilla real |
| `pruebas/08-ficha-trabajador.js` | La ficha del trabajador guarda y vuelve a mostrar los datos para T-Registro y AFP Net, valida DNI, carné y CUSPP, y las fichas antiguas siguen funcionando |
| `pruebas/09-reportes-un-solo-lugar.js` | El 04 ya no muestra los diez reportes que repite el 07; «Reportes y EEFF» abre el reporte en 07; sin acceso al 07, los reportes se siguen viendo en el 04 |
| `pruebas/10-mi-empresa.js` | «Mi empresa» guarda razón social, nombre comercial y RUC una sola vez y llegan a los módulos; en Ajustes quedan de solo lectura; rechaza un RUC inválido; muestra lo que falta configurar por módulo; quien no es dueño no puede cambiar los datos |
| `pruebas/11-lista-de-cierre.js` | El Control de Cierre muestra por libro qué asientos faltan (p. ej. Recibos por Honorarios sin enviar desde 05), no deja cerrar con pendientes, acepta «No aplica» con motivo, y el Diario pasa a PRECIERRE cuando solo faltan ajustes |

## Correrlas a mano

```
./build.sh
cd pruebas
npm install
npx playwright install chromium
node correr.js            # todas
node correr.js Ingreso    # solo las que contienen "Ingreso" en el nombre
```
