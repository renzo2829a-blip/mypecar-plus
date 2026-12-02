# Auditoría móvil SaaS de MYPECAR PLUS — documento consolidado

**Fecha:** 2 de diciembre de 2026 · **Alcance:** módulos 01 Ventas, 02 Compras y 03 Caja y Bancos, vistos en celular Android (Chrome), con datos de ejemplo cargados.
**Estado:** PARCIAL. Faltan por revisar 04 Libro Diario, 05 Personal, 06 Activos Fijos, 07 Reportes, 08 Auditoría, 09 Inventario, las pestañas «Alertas» y «Seguridad» de Compras, la pantalla de Módulos, el login y el menú del Asistente.
**Firma:** CARLOS FLORES FIGUEROA

Etiquetas de certeza: **Visible** (se ve en la captura) · **Probable** (se deduce, falta confirmar) · **Funcional** (necesita prueba real).
Prioridades: **P0** crítico · **P1** alto · **P2** medio · **P3** detalle.

---

## 1. Veredicto

MYPECAR es sólido en lo contable (las cifras cuadran entre módulos, hay verificaciones automáticas, OCR bancario sin subir datos) pero hoy se comporta como **«web de escritorio adaptada»**, no como **«aplicación móvil profesional»**.

**Nota promedio: 5.6 / 10** (22 pantallas calificadas con la tabla de pesos: Diseño 15 %, Jerarquía 15 %, UX 20 %, Espacio 10 %, Táctil 15 %, Legibilidad 10 %, Consistencia 10 %, Percepción comercial 5 %).

Casi todos los problemas están en **piezas compartidas** (encabezado, tarjetas, tablas, avisos, formularios, botones), no en cada pantalla. Arreglarlas una vez mejora los 9 módulos.

**Respuesta a «¿somos para computadora o celular?»:** hoy somos computadora primero con acompañante móvil. La meta recomendada es **móvil primero para el trabajo diario** (vender, comprar, cobrar, consultar, alertas, Asistente) y **computadora para el trabajo pesado** (Libro Diario, Reportes, planilla, importación masiva, conciliación con Excel).

## 2. Notas por pantalla

| # | Pantalla | Nota |
|---|---|---|
| 1 | 01 Panel General (vacío) | 6.7 |
| 2 | 01 Ajustes | 6.5 |
| 3 | 01 Panel General con ejemplo | 6.4 |
| 4 | 01 Tarjetas y gráfico | 5.7 |
| 5 | 01 Tablas Clientes / Últimas ventas | 5.4 |
| 6 | 01 Registrar Venta | 5.6 |
| 7 | 01 Registro de Ventas (lista) | 5.0 |
| 8 | 01 Clientes | 5.8 |
| 9 | 01 Asiento Resumen | 5.5 |
| — | Aviso «Prueba gratuita» (todas) | 6.0 |
| 10 | 02 Panel General | 5.7 |
| 11 | 02 Registro de Compras (lista) | 4.9 |
| 12 | 02 Importar Masivo | 5.8 |
| 13 | 02 Registrar Compra | 5.7 |
| 14 | 02 Asiento Resumen | 5.3 |
| 15 | 02 Proveedores | 5.2 |
| 16 | 03 Panel General | 5.2 |
| 17 | 03 Movimientos (lista) | 4.6 |
| 18 | 03 Asiento Resumen | 5.3 |
| 19 | 03 Conciliación bancaria | **6.2** |
| 20 | 03 Atajos Frecuentes | **6.4** |
| 21 | 03 Registrar Movimiento | 5.0 |

## 3. Lo que ya funciona bien (conservar y copiar al resto)

- Encabezado en 2×2 y pestañas de una sola fila (ya unificado).
- Cifras coherentes entre módulos (IGV, por cobrar, por pagar, inventario) y verificaciones automáticas visibles («Partida doble cuadrada», «Cuadre con el Panel» con ✔).
- Etiquetas de estado claras (COBRADO verde / PENDIENTE amarillo) y montos alineados.
- **Conciliación bancaria** en pasos (Paso 0, 1, 2) con OCR en el navegador: es el mejor patrón móvil del sistema y un argumento comercial.
- **Atajos Frecuentes de Caja** con colores con sentido (egresos rosado, ingresos verde): es la puerta de entrada natural en el celular.
- Cuadre en vivo Debe / Haber / Diferencia en «Registrar Movimiento».
- Confirmación antes de borrar un cliente con ventas.
- Mensaje de privacidad «nada se sube a ningún servidor».
- Color propio por módulo (ayuda a ubicarse).
- Instalación como app, aviso de novedades, Asistente con datos de los 9 módulos.

## 4. Patrones repetidos en los 3 módulos (confirmados)

| Patrón | 01 | 02 | 03 |
|---|---|---|---|
| Gráfico en blanco en el celular | ✔ | ✔ | ✔ |
| Tarjetas de números una por fila | ✔ | ✔ | ✔ (8) |
| Tablas anchas con el dato clave fuera de pantalla | ✔ | ✔ | ✔ |
| Herramientas avanzadas antes de la lista | ✔ | ✔ | ✔ |
| Formulario antes de la lista en maestros | ✔ | ✔ | — |
| Jerga contable a la vista | ✔ | ✔ | ✔ |
| Tutorial de atajos con «(a la derecha)» | ✔ | ✔ | ✔ |
| Acción principal enterrada entre 6 a 8 pestañas | ✔ | ✔ | ✔ |
| Restos de restaurante / pollería | ✔ | ✔ | — |
| Avisos apilados que se tapan entre sí | ✔ | ✔ | ✔ |

## 5. Lista priorizada de mejoras

### P0 — críticos
| ID | Hallazgo | Cert. | Dónde |
|---|---|---|---|
| P0-1 | **Gráficos en blanco** (cuadro de ~600 px sin nada, solo la leyenda). Parece falla general de los gráficos en el celular. Diagnosticar si es carga de la librería, altura del contenedor o datos. | Visible / Funcional | 01, 02, 03 |
| P0-2 | **Listas con tablas de 6 a 12 columnas**: hay que deslizar de lado, el Total y las acciones quedan fuera de pantalla, filas de media pantalla por el concepto. Pasar a **vista de tarjetas** en el celular (cliente/proveedor, comprobante, fecha, total, estado; acciones al tocar). | Visible | 01, 02, 03 |
| P0-3 | **Datos de ejemplo de 03 incoherentes en producción:** Ingresos S/ 0.00, Egresos 24,171.47, Saldo −24,171.47, Bancos negativo y «Diferencia sin conciliar» en rojo, en una empresa que vendió S/ 30,209. En la copia de pruebas daba ingresos 28,580.55 y 21 movimientos. Causa aún desconocida. Es defecto propio de los ejemplos. | Probable | 03 |
| P0-4 | **Aviso «Prueba gratuita» fijo sobre la pantalla:** tapa el aviso de ejemplo y títulos/filas al hacer scroll. «Suscribirme» es un enlace subrayado pequeño. | Visible | todas |

### P1 — altos
| ID | Hallazgo | Cert. |
|---|---|---|
| P1-1 | **Acción principal enterrada:** «Registrar Venta/Compra» es la 5.ª o 6.ª de 6 a 8 pestañas y el formulario va tras un tutorial. Proponer botón «+» fijo o barra inferior (Inicio · Registrar · Cobros/Pagos · Consultas · Más). | Visible |
| P1-2 | **Encabezado alto** (~25 % de la pantalla: logo, título, Sede, RUC, Periodo, Guardado). Compactar a 1–2 líneas. | Visible |
| P1-3 | **Zona única de avisos** de una línea (prueba, ejemplo, novedades) en lugar de bloques de ~300 px que se superponen. | Visible |
| P1-4 | **Tarjetas de KPI** en 2 columnas compactas (7–8 tarjetas de 165 px hoy). Eliminar tarjetas con cero sin valor. | Visible |
| P1-5 | **Formularios largos** (4–5 pantallas): 4 campos en una fila (se corta «03 Bole…»), etiquetas de 2 líneas que desalinean, 6 montos, casillas de ~11 dp. Reagrupar, 2 columnas, objetivo táctil ≥ 44 dp, total fijo abajo. | Visible |
| P1-6 | **PCGE obligatorio en cada venta:** autocompletar la cuenta según el tipo y dejar el cambio en «Avanzado». | Visible |
| P1-7 | **Registrar Movimiento (03) exige armar el asiento** (cuenta, centro de costo, Debe, Haber). Simplificar: monto, concepto, categoría; líneas contables en «Avanzado». | Visible |
| P1-8 | **Herramientas avanzadas a la vista** (Conciliar con SUNAT, Exportar SIRE, Reconstruir, Reparar nombres, Exportar JSON): pasarlas a un menú «Herramientas ▾». «Reparar nombres» sugiere que la app daña datos. | Visible |
| P1-9 | **Maestros (Clientes/Proveedores):** lista primero con «+ Nuevo»; encabezado del maestro desordenado (título partido, botones apilados). | Visible |
| P1-10 | **Íconos editar/borrar** de ~18 dp y pegados: separar y ampliar a 44 dp; mantener la confirmación. | Visible |
| P1-11 | **Asientos Resumen** solo para contador: título de 2 a 3 líneas, «destino 94», «Clase 9», columna Naturaleza fuera de pantalla. Modo simple para el dueño y detalle contable plegado. | Visible |
| P1-12 | **Traspaso manual entre módulos con archivos JSON** («descarga y súbelo en Libro Diario»). Verificar si existe enlace automático y, si no, automatizarlo. | Probable / Funcional |
| P1-13 | **Ejemplos de 02:** «En cuentas principales — corregir (6)» en rojo y triángulos rojos en las 6 compras (cuenta 6011). Una empresa nueva vería alertas en su primera pantalla. Resolver el pendiente del catálogo 6011 y ajustar el ejemplo. | Probable |
| P1-14 | **Restos de muestras antiguas:** cliente «Corporación Eventos del Sur», proveedores «Carbones del Norte», «Avícola San Fernando», «Balanzas Perú», «Enel»; logo del pollo; «Razón Social del Restaurante»; Salón/Delivery; «Venta de alimentos»; texto 10.5 % de pollerías. Limpiar y neutralizar según el rubro. | Visible / Probable |
| P1-15 | **Mensaje «SUNAT no permite autocompletar…»** resta imagen comercial. Comprobar si la búsqueda de RUC funciona en otra parte y, si es así, ofrecerla aquí. | Visible / Funcional |
| P1-16 | **Tutorial de atajos** dice «(a la derecha)» y lo ocupa casi una pantalla en el celular. Plegarlo y corregir el texto. | Visible |

### P2 — medios
- Cuadros del navegador («mypecar.net.pe dice») → modal propio con la marca (y mismo estilo en todos los módulos).
- Sistema de botones: hoy 6 colores (verde, turquesa, azul, violeta, naranja, negro). Un primario, el resto neutros. El principal de Caja es **rojo** (parece peligro).
- Debe verde y Haber rojo (en contabilidad no son «bueno/malo»); ceros en rojo.
- Asistente y ícono del gráfico flotantes que tapan filas (zona segura inferior).
- Tablas que «saltan» de 6 a 4 columnas segundos después de abrir.
- Lupa azul suelta sin etiqueta (Ajustes, Clientes, Proveedores) e inconsistente (Clientes tiene «Buscar SUNAT» y Proveedores no).
- Pestañas en distinto orden entre módulos; 6 a 8 pestañas por módulo.
- Ajustes: formulario largo sin agrupar (acordeones).
- Selector «Seleccionar archivo» con estilo del navegador (Conciliar, Importar).
- Importar Masivo: avisar «mejor desde computadora».
- Casillas rojas con valor cero («Solo pendientes de cuenta (0)»).
- Gráficos vacíos sin estado explicativo.
- Datos de ejemplo: correlativos desordenados (B001-187/189), sin marca «Ejemplo» por fila, riesgo de que «Reconstruir» duplique clientes de ejemplo.
- Texto de ayuda gris muy pequeño en todo el sistema.

### P3 — detalles
- Colores muy saturados por módulo (rojo, magenta) → tonos más calmos.
- Botón negro «Escanear QR» fuera de paleta.
- Tipografía monoespaciada amarilla en RUC y periodo.
- Pie de página de 4 líneas con «© Renzo Flores» (mejor marca o razón social).
- «Asiento Resumen» como nombre de pestaña (jerga).
- Texto «1212» vs cuenta «121».

## 6. Defectos de datos de ejemplo ya corregidos en esta sesión
- Ajustes decía «ya tiene tus datos» aunque no había movimientos.
- Fechas de ejemplo posteriores a hoy.
- Ventas de ejemplo con categoría distinta a la configurada (Salón/Delivery).
- «Primeros pasos» pedía «registra tu primera venta» con ventas de ejemplo.
Todos publicados. Aplican solo al cargar los ejemplos de nuevo.

## 7. Plan de implementación en grupos (uno a la vez; probar login y cambio de empresa en cada uno)

**Grupo 0 — Diagnóstico y datos (sin cambio visual):** P0-1 (¿por qué no dibuja?), P0-3 (ejemplo de 03), P1-13, P1-14, correlativos.
**Grupo 1 — Capa móvil compartida:** P0-2 (tarjetas), P0-4 y P1-3 (zona de avisos), P1-2 (encabezado), P1-1 (acción principal / barra inferior), P1-4 (KPIs), P2 del Asistente flotante.
**Grupo 2 — Formularios y maestros:** P1-5, P1-6, P1-7, P1-9, P1-10, P1-16, P1-8.
**Grupo 3 — Contenido y modo simple:** P1-11, P1-12, P1-15, jerga, ayudas, modales propios.
**Grupo 4 — Pulido (P2/P3).**

Reglas de cada grupo: no tocar la base de datos; no cambiar nombres `mypecar-sync.js` / `mypecar-login.js`; probar con CLIENTE DEMO DOS; reportar qué se publicó.

## 8. Pendientes de revisión y decisiones del dueño
- **Pantallas por revisar:** 04, 05, 06, 07 (29 pestañas), 08, 09; pestañas «Alertas» y «Seguridad» de Compras; Módulos; login; Asistente.
- **Decisión:** catálogo 6011 (02 frente a 04); auditor predeterminado «CARLOS FLORES FIGUEROA» en 07/08.
- **Funcional por probar:** P0-1, P0-3, P1-12, P1-15, botón borrar con confirmación en todos los módulos.
