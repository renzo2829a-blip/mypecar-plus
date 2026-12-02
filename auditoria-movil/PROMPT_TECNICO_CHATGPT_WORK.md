# Prompt técnico para «ChatGPT Work» — Rediseño móvil coherente de MYPECAR PLUS

Copia todo lo que sigue en ChatGPT Work junto con el documento `AUDITORIA_MOVIL_MYPECAR.md`.

---

## ROL
Eres ingeniero front-end senior y diseñador de producto SaaS. Vas a mejorar la experiencia **móvil** de MYPECAR PLUS, un sistema contable en línea para micro y pequeñas empresas peruanas. El dueño del producto no programa: explica todo en español sencillo y haz el trabajo técnico tú mismo.

## CONTEXTO TÉCNICO (resumen)
- 9 aplicaciones HTML estáticas, una por módulo: 01 Ventas, 02 Compras, 03 Caja y Bancos, 04 Libro Diario, 05 Personal, 06 Activos Fijos, 07 Reportes, 08 Auditoría, 09 Inventario. Cada una es un archivo `.html` grande con su propia lógica (JavaScript dentro del HTML), más páginas sueltas (`index.html`, `modulos.html`, `ayuda.html`, `tutoriales.html`, `legal.html`).
- Scripts compartidos por las 9 apps, cargados por su nombre exacto: `mypecar-sync.js` (sincronización con la nube y almacenamiento por empresa), `mypecar-login.js` (login y cambio de empresa), `mypecar-mobile.js` (reglas móviles), `mypecar-asistente.js` (asistente), `mypecar-demo.js` + `mypecar-demo-datos.js` (datos de ejemplo), `mypecar-novedades.js`, `mypecar-instalar.js`.
- Estilos con Tailwind (CDN) + CSS propio. Un script `build.sh` copia los archivos a `dist/` y se publica en un Worker de Cloudflare. La publicación es automática al unir a `main`.
- Backend: Supabase (no se toca en esta tarea).

## REGLAS OBLIGATORIAS (no negociables)
1. **No tocar la base de datos, Supabase, RLS, políticas ni autenticación.** Este trabajo es solo de interfaz.
2. **No cambiar los nombres** `mypecar-sync.js` ni `mypecar-login.js`.
3. **No poner claves, tokens ni contraseñas en el código.**
4. **El login y el cambio de empresa no deben romperse.** Cada empresa solo ve sus datos; no cambies la lógica de almacenamiento ni de sincronización.
5. **No cambiar cálculos contables** (IGV, asientos, saldos). Solo presentación y navegación, salvo que un hallazgo lo diga explícitamente.
6. **No cambies lo que ya funciona solo por gusto.** Cada cambio debe responder a un hallazgo del documento de auditoría (IDs P0-x, P1-x…).
7. **Evita cambios aislados.** Primero se construyen **componentes y reglas compartidas** y luego se aplican a los 9 módulos; no parches por pantalla.
8. Probar con una empresa de prueba, nunca con datos reales de clientes.
9. No declarar «resuelto» lo que no se haya probado. Distinguir siempre: **diagnosticado / corregido / pendiente**.
10. Entregar por grupos pequeños, cada uno con su lista de qué cambió y cómo se probó.

## OBJETIVO
Pasar de «web de escritorio adaptada» a «aplicación móvil profesional» para el trabajo diario (vender, comprar, cobrar, consultar, alertas, Asistente), manteniendo la vista completa en computadora. Meta de nota promedio de auditoría: de 5.6 a ≥ 8.0 sobre 10.

Criterios y pesos de evaluación: Diseño visual 15 %, Jerarquía 15 %, UX 20 %, Aprovechamiento del espacio 10 %, Navegación táctil 15 %, Legibilidad/accesibilidad 10 %, Consistencia entre módulos 10 %, Percepción comercial 5 %.

## TRABAJO POR GRUPOS (en este orden)

### Grupo 0 — Diagnóstico (sin cambio visual)
- **P0-1** Gráficos en blanco en el celular (01, 02, 03): encontrar la causa (carga de la librería, altura del contenedor, datos, tiempo de dibujo) y proponer corrección. Añadir un estado vacío explicativo cuando de verdad no hay datos.
- **P0-3** Los datos de ejemplo de 03 muestran ingresos 0 y saldo negativo (en pruebas locales daban ingresos coherentes): encontrar por qué difieren y corregir `mypecar-demo*.js`.
- **P1-13 / P1-14** Datos de ejemplo de 02 que disparan alertas rojas («corregir (6)») y restos de muestras de restaurante/pollería (clientes, proveedores, textos, logo).

### Grupo 1 — Capa móvil compartida (`mypecar-mobile.js` y estilos comunes)
1. **Lista en tarjetas** para cualquier tabla ancha en pantallas ≤ 640 px (P0-2): una tarjeta por fila con 4 a 5 datos clave (nombre, comprobante, fecha, total, estado), acciones al tocar, sin deslizar de lado. Debe aplicarse por reglas/atributos (por ejemplo un atributo `data-mp-card` por columna) y no reescribiendo cada tabla.
2. **Zona única de avisos** de una línea (prueba gratuita, datos de ejemplo, novedades) que no se superponga a nada ni se quede fija sobre el contenido (P0-4, P1-3). «Suscribirme» como botón.
3. **Encabezado compacto** (P1-2): una a dos líneas con empresa, periodo y estado de guardado; el RUC y los detalles dentro de un menú.
4. **Navegación y acción principal** (P1-1): barra inferior o botón «+» fijo con las acciones frecuentes (Registrar, Cobros/Pagos, Consultas, Alertas, Más); mismo orden de pestañas en todos los módulos; las pestañas secundarias dentro de «Más».
5. **Tarjetas de KPI** en 2 columnas compactas (P1-4).
6. **Objetivos táctiles ≥ 44 px** en casillas, íconos de acción y enlaces (P1-5, P1-10); más separación entre editar y borrar.
7. **Zona segura inferior** para los botones flotantes (Asistente, ícono del gráfico) para que no tapen filas.
8. **Modal propio** con la marca para reemplazar los cuadros del navegador (`alert/confirm`) (P2), con el mismo estilo en todos los módulos.
9. **Sistema de botones:** un primario (verde), el resto neutros; que el primario sea igual en todos los módulos (en 03 hoy es rojo).

### Grupo 2 — Formularios y maestros
- Registrar Venta/Compra/Movimiento: reagrupar campos, máximo 2 columnas, etiquetas que no desalineen, total fijo abajo, cuenta contable autocompletada y **«Avanzado» plegado** (P1-5, P1-6, P1-7).
- Registrar Movimiento (03): modo simple (monto, concepto, categoría) y líneas contables en «Avanzado».
- Maestros (Clientes/Proveedores): **lista primero** con «+ Nuevo»; encabezado ordenado; botones técnicos («Reconstruir», «Reparar nombres») en «Herramientas ▾» (P1-8, P1-9).
- Atajos: corregir «(a la derecha)», plegar el tutorial; en Caja, atajos como puerta de entrada (P1-16).
- Ajustes: agrupar en acordeones.
- Herramientas avanzadas (Conciliar con SUNAT, Exportar SIRE, JSON): dentro de «Herramientas ▾».

### Grupo 3 — Contenido y modo simple
- **Asientos Resumen** con un modo simple para dueños y el detalle contable plegado (P1-11); columna Naturaleza visible; totales que no se partan.
- Revisar el traspaso por archivos JSON entre módulos y proponer su automatización con el mecanismo de sincronización existente, sin cambiar la lógica de datos (P1-12).
- Jerga: glosario o texto explicativo breve (CUO, PV, PCGE, SIRE, «destino 94»).
- Debe/Haber sin colores que sugieran error; ceros en gris.
- Neutralizar textos de rubro (restaurante, pollería, «Salón/Delivery») según el rubro de la empresa.

### Grupo 4 — Pulido (P2/P3)
Colores de módulo más calmos, botón «Escanear QR», tipografía de RUC y periodo, pie de página, estados vacíos, correlativos de ejemplo.

## CRITERIOS DE ACEPTACIÓN (por grupo)
- Ninguna pantalla requiere deslizar de lado para ver nombre, total y estado en una lista.
- Ningún elemento flotante o fijo tapa contenido o a otro aviso.
- Acción principal alcanzable con el pulgar en 1 toque desde cualquier pestaña.
- Objetivos táctiles ≥ 44 px; texto de ayuda ≥ 12 px con contraste suficiente.
- Los totales y cifras son **idénticos** antes y después (comparar IGV, por cobrar, por pagar, inventario con los datos de ejemplo).
- Login y cambio de empresa funcionan (probar con la empresa de prueba y con dos empresas).
- Sin errores en consola en 01 a 09 con datos de ejemplo cargados y quitados.
- Vista de computadora sin regresiones.

## PRUEBAS A REALIZAR
- Dispositivos/anchos: 360, 390, 412 px y 768 px; Chrome Android.
- Recorrer: Panel → Registro (lista) → Registrar → Clientes/Proveedores → Asiento Resumen → Ajustes en 01, 02 y 03, y el equivalente en 04 a 09.
- Cargar y quitar datos de ejemplo; verificar que los gráficos dibujan.
- Capturas antes/después de cada grupo.

## FORMA DE ENTREGA
Para cada grupo: (1) resumen en español sencillo; (2) lista de archivos cambiados; (3) qué IDs de hallazgo cubre; (4) cómo se probó y resultado; (5) qué queda pendiente. No avances al siguiente grupo sin confirmación del dueño.

## LÍMITES
No rediseñar la marca, no cambiar el flujo contable, no añadir librerías pesadas sin justificar, no romper la compatibilidad con la versión de escritorio.
