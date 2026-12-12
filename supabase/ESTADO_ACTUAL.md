# Estado real de Supabase (proyecto MYPECAR) — 2026-11-24

Este documento es la fuente de verdad de lo que hay aplicado. Si cambia algo en Supabase, se actualiza aquí.

## Reglas de acceso (RLS)
- RLS activo en todas las tablas de `public`. Nunca se desactiva.
- Tablas de datos (`app_config`, `ventas`, `compras`, `caja_movimientos`, `diario_*`, `personal_trabajadores`, `activos*`,
  `inventario_*`): leer, insertar, actualizar y borrar exigen **miembro de la empresa + empresa autorizada + permiso para ese módulo**.
  En `app_config` además la **escritura** exige **licencia vigente** (`empresa_licencia_vigente`).
- `empresas`: ver las propias; crear solo a tu nombre y **siempre queda "pendiente"** (disparador `trg_forzar_empresa_nueva_pendiente`);
  editar solo el dueño; el estado y la licencia los protegen `trg_proteger_estado_empresa` y `trg_proteger_licencia_empresa`.
- `empresa_usuarios` e `invitaciones_pendientes`: solo el dueño administra (ver `pg_policies`).
- Sin políticas a propósito (el navegador no las toca): `administradores`, `solicitudes_pago`, `pagos_recibidos`, `avisos_enviados`,
  `pruebas_gratis`, `go_maestro_diario`, `decolecta_cache`, `keepalive_log` y las tablas `respaldo_*`.

## Funciones y disparadores clave
- `reportar_pago` (acceso provisional de 48 h con RUC real, tope diario y tope por hora), `ruc_valido`, `yape_conciliar`,
  `iniciar_prueba_gratis` (prueba de 14 días), `fin_prueba_al_extender_licencia` (el pago convierte la prueba en suscripción),
  `empresa_licencia_vigente`.
- Tarea diaria `suspender_vencidas` (05:10 UTC): pasa a "suspendida" la empresa con licencia vencida y sin gracia.

## Edge Functions
- `ruc-dni` (exige sesión), `avisar` (v6: registro, pago reportado y prueba iniciada), `yape-webhook`, `consulta-documento` (anterior).

## Migraciones (orden)
lote1 (funciones endurecidas) · lote2 (empresas y catálogo con membresía) · lote3 (permisos sobrantes) · respaldo 20-nov ·
admin_activacion_empresas · pagos_yape · acceso_provisional_48h · respaldo 24-nov · grupoA (empresa nueva siempre pendiente) ·
grupoB (provisional a prueba de abuso) · prueba_gratis_14_dias · prueba_gratis_fin_de_prueba_al_pagar.

## Revisión de seguridad (24-nov-2026)
- Migración `quitar_permisos_peligrosos_go_maestro_decolecta`: se quitó TRUNCATE, TRIGGER y REFERENCES a `anon` y `authenticated` en
  `go_maestro_diario` y `decolecta_cache` (con autorización expresa del dueño). RLS y "sin políticas" se mantienen. Reversible con GRANT.
- Migración `minimo_permiso_tablas_internas`: `app_version_minima` queda solo lectura para usuarios con sesión; `app_config_respaldo` y
  `keepalive_log` sin acceso desde el navegador. Ya estaban bloqueadas por RLS; ahora tampoco tienen el permiso.
- Funciones `SECURITY DEFINER`: todas tienen `search_path` fijo. Las internas (disparadores, tareas programadas, Yape, renovar) NO las puede
  ejecutar ni `anon` ni `authenticated`. Las 19 que puede ejecutar un usuario con sesión son las que usa la aplicación (14 vía `rpc`) o las
  que usan las políticas de RLS (`es_miembro_de_empresa`, `empresa_autorizada`, `empresa_licencia_vigente`, `puedo_unirme_como_creador`,
  `ping_db`). Cada una valida por dentro que el usuario sea miembro/dueño/administrador. No se deben revocar.
- `ping_db()` (la única que puede ejecutar `anon`) solo devuelve `{ok, hora}`; no lee datos. Se deja como está por si algún monitor externo
  la usa para mantener activo el proyecto Free.
- Prueba con CLIENTE DEMO DOS (dueño con sesión): ve sus propios datos, lee la versión mínima y no puede escribirla.

## Auditoría de seguridad y usabilidad (24-nov-2026, segunda parte)
- `consulta-documento` (v27): estaba ABIERTA a cualquiera sin sesión (verify_jwt=false) y consultaba DNI/RUC con la clave de
  Decolecta. Ahora es el mismo código que `ruc-dni`: exige sesión, ser miembro de la empresa, número válido y límite de uso.
  Copia en `supabase/functions/consulta-documento/index.ts`.
- Datos leídos (mypecar-sync.js `neutralizarHtml`): además de < y >, las comillas " y ' dentro de los textos pasan a ” y ’.
  Cierra la inyección de atributos (p. ej. un nombre de producto con `" onmouseover="…`), comprobada en prueba antes del arreglo.
- `_headers`: Content-Security-Policy con object-src 'none', base-uri 'self', frame-ancestors 'self', form-action 'self'.
- `yape-webhook` exige la clave secreta (rechaza si no está configurada); `avisar` exige sesión y membresía.
- Accesibilidad (mypecar-mobile.js): todo botón de solo ícono recibe nombre y tooltip; los campos sin etiqueta toman la de su
  costado o la de su columna (de ~300 sin etiqueta a 13).

## Portal del administrador (24-nov-2026)
- Migración `admin_portal_resumen_y_pagos`: funciones NUEVAS solo de lectura `admin_resumen_empresas()` (empresas con plan_nombre,
  prueba gratis, usuarios y último pago reportado) y `admin_listar_pagos(p_dias)` (solicitudes y pagos Yape recibidos). Ambas exigen
  `es_admin()`; `anon` sin permiso. `admin.html` las usa y, si fallan, vuelve a `admin_listar_empresas()`.
- Versión mínima: `VERSION_SYNC` y `MYPECAR_APP_VERSION` = 2026-11-24; `app_version_minima` se sube a 2026-11-24 después de publicar.

## Tipo de cambio SUNAT automático (24-nov-2026)
- Tabla `tipo_cambio_sunat` (caché del T.C. publicado por SUNAT; dato público). RLS activo, sin políticas, sin permisos para
  anon/authenticated: solo la usa la Edge Function `tipo-cambio` (verify_jwt, exige sesión, límite 60/min por usuario).
- Fuentes: Decolecta (DECOLECTA_TOKEN) y, para el día de hoy, https://www.sunat.gob.pe/a/txt/tipoCambio.txt. Si ese día no hubo
  publicación, usa el último publicado (hasta 4 días antes). Cada fecha se consulta a la fuente una sola vez.
- En 01/02/03 `config.tcAutomaticoSunat` (encendido en empresas nuevas confirmadas con la nube; las existentes, en Ajustes).
- Portal admin: Google pide elegir cuenta y, si la cuenta no es administradora, lo dice y permite cambiarla.

## Correos al cliente en la prueba gratuita (24-nov-2026)
- `avisar` v7: al iniciar la prueba también envía la **bienvenida** al correo de la sesión del cliente (una vez; clave `bienvenida`).
- `pruebas_gratis.email`: lo guarda `iniciar_prueba_gratis` desde el JWT (no se lee auth.users).
- Edge Function `recordatorios-prueba` (verify_jwt=false; exige la clave de Vault `cron_recordatorios` vía
  `verificar_cron_recordatorios`, solo service_role): correos cuando quedan 4 días, 1 día y al terminar (hasta 3 días después).
  Se marca en `avisos_enviados` solo si el correo salió. `{probar:true}` no envía.
- Tarea `mypecar-recordatorios-prueba` (pg_cron, 14:05 UTC = 09:05 Perú) con **pg_net** (activado para esto). Los permisos de
  `net` para anon/authenticated los otorga supabase_admin y no se pueden quitar desde postgres; el esquema `net` no está en la API.
- **Remitente:** si `RESEND_FROM` no es un dominio verificado en Resend (p. ej. sigue en onboarding@resend.dev), Resend solo
  entrega al correo dueño de la cuenta Resend: los correos a clientes fallan (se ve en los registros de las funciones).

## Pendientes conocidos
- "Leaked password protection": no disponible en el plan Free (el panel pide plan Pro). Se activa en Auth → Sign In / Providers → Email si
  algún día se pasa a Pro.
- Sin respaldos automáticos (plan Free): solo existen las copias `respaldo_*` dentro de la misma base y la foto diaria `app_config_respaldo`.
  Falta un respaldo externo periódico (decisión del dueño sobre dónde guardarlo).

## Aviso de novedades (25-nov-2026)
- `novedades.json` + `mypecar-novedades.js` (cargado en `modulos.html` y los 9 módulos): aviso pequeño con botón «Aceptar» que cada cliente ve una vez por actualización (cookie `mpn` con la versión vista).
- **Al publicar algo que el cliente note:** editar `novedades.json` (cambiar `version`, p. ej. `2026-12-01.1`, y la lista `items`, máx. 5 líneas cortas). Si no se cambia `version`, nadie vuelve a ver el aviso.
- Invitación para instalar la app en el celular: `mypecar-instalar.js` + `manifest.webmanifest` + `sw.js` (cookie `mpi`).

## Varios usuarios a la vez (1-dic-2026)
- **No hay Supabase Realtime** a propósito: `app_config` no está en la publicación `supabase_realtime` y sus filas pesan hasta 12 MB (media 139 kB), mucho más que el límite de un mensaje Realtime. En su lugar, `mypecar-sync.js` pregunta cada ~20 s (y al volver a la pestaña) solo `clave, actualizado_en` de lo protegido, y si otra persona guardó algo nuevo muestra «Otra persona guardó cambios… Actualizar» (`revisarCambiosDeOtros`). No cambia la base de datos.
- **Protección ampliada** (`LISTAS_PROTEGIDAS`): además de cada mes de cada módulo, ahora se protegen clientes, proveedores, trabajadores, contratos, locadores, vacaciones, activos, bajas y movimientos de stock (antes: la última en guardar borraba lo de la otra).
- **Clientes y proveedores se combinan** por RUC (`LISTAS_UNIBLES`) en vez de pedir recargar; si es el mismo RUC, manda lo de quien guarda.
- **Sin falsas alarmas:** si el contenido de una lista/mes es idéntico al que este equipo bajó (huella, `mypecar_huellas_nube`), no se considera conflicto aunque la nube tenga una versión más nueva.
- Límite que sigue: el resto de cambios en la MISMA lista/mes a la vez (p. ej. dos ventas del mismo mes) sigue pidiendo recargar y volver a registrar lo que falte; el guardado por registro individual queda pendiente.
- **¿Quién guardó? (1-dic-2026):** función nueva `nombres_miembros_empresa(p_empresa_id)` (solo lectura; la puede ejecutar solo `authenticated`, y solo devuelve algo a miembros de esa empresa). Devuelve `user_id` + nombre (`nombre_mostrado` o la parte del correo antes de la @; nunca el correo completo). Los avisos dicen «María guardó cambios en la lista de clientes…» y el aviso de conflicto «María está editando esto». Si no se puede saber, dice «Otra persona». Respaldo previo: 24-nov; la función no toca datos y se revierte con `drop function`. Security Advisor revisado después: sin hallazgos nuevos salvo el aviso informativo habitual de funciones `SECURITY DEFINER` para `authenticated`, igual que las demás.
- **«Tu nombre» (1-dic-2026):** función nueva `guardar_mi_nombre(p_empresa_id, p_nombre)` (solo `authenticated`; cada usuario cambia únicamente SU fila de `empresa_usuarios.nombre_mostrado`; máx. 60 caracteres, sin etiquetas HTML). En el menú de la empresa: «✏️ Tu nombre». Si la empresa tiene 2 o más personas y alguien no puso su nombre, se le pregunta una vez (se pospone 30 días con «Ahora no»). Probado en la base con una transacción que se revierte (limpia etiquetas, corta a 60, vacío = sin nombre, empresa ajena = error). Respaldo previo: 24-nov; Security Advisor después: solo el aviso informativo habitual de funciones `SECURITY DEFINER`.

## Datos de ejemplo coherentes en los 9 módulos (1-dic-2026)
- Empresa ficticia **única** (comercializadora de abarrotes, 3 meses que terminan en el periodo activo). Los datos están en `mypecar-demo-datos.js` y se **generaron ejecutando el código real de cada módulo** (`herramientas/generar-datos-demo/`): lo vendido en 01 sale del inventario de 09; lo comprado en 02 entra a 09; cobros y pagos van a 03 (con la factura que cancelan); la planilla (05) y la depreciación (06) llegan al 04; el cierre de existencias del 04 da el costo de ventas; 07 y 08 reportan esas mismas cifras.
- **Verificado** con `coherencia.js`: ventas netas del 04 = base de 01; costo de ventas = unidades × costo; inventario de 09 = cuenta 201 = existencias del cierre; por cobrar 121 = ventas a crédito pendientes (01 y 07); por pagar 421 = compras pendientes (02 y 07); planilla 05 = pago en 03/04; depreciación acumulada 06 = cuenta 391; balance del 04 cuadra; caja y bancos nunca negativos.
- Se muestran **solo en pantalla** (`esDemo:true`); `mypecar-sync.js` las descarta al escribir (`quitarDemo`, incluye objetos sueltos como existencias por periodo) y al publicar. Aparecen en empresas recién creadas en ese equipo, o con el botón **«Cargar datos de ejemplo» en Ajustes** de cada módulo vacío (también por el Asistente); «Quitar datos de ejemplo» está en el aviso amarillo y en Ajustes.
- En el mes en curso, los días del ejemplo se comprimen hasta hoy (mínimo día 4) para no mostrar movimientos «del futuro».
- **Corrección (1-dic-2026):** «módulo vacío» para cargar datos de ejemplo = **sin movimientos** (ventas, compras, asientos, stock…). Tener ya un cliente, proveedor o producto guardado ya no bloquea la opción (antes, en 01/02/09, la tarjeta de Ajustes decía «este módulo ya tiene tus datos» aunque no hubiera ventas).

## 2026-12-01 · Correcciones de datos de ejemplo (auditoría móvil)
- Fechas de ejemplo del mes en curso ya no pasan de hoy (antes se forzaba mínimo día 4).
- Las ventas de ejemplo usan las categorías de venta que tenga la empresa (ej. Salón/Delivery) para que los totales por categoría no salgan en cero.
- La guía «Primeros pasos» (01 y 02) cuenta los datos de ejemplo: ya no pide «registra tu primera venta» si hay ventas de ejemplo.
- Pendiente: correlativo de comprobantes de ejemplo en orden (B001-187/189).

## 2026-12-02 · Datos de ejemplo de Caja (03) e Inventario (09) con la nube conectada
- Causa: 03 y 09 reciben desde la nube la foto de Ventas/Compras, que se publica SIN datos de ejemplo; al recibirla retiraban los movimientos «de origen ventas/compras», incluidos los de ejemplo (Caja mostraba ingresos S/ 0 y saldo negativo).
- Corrección: los movimientos de ejemplo (esDemo) ya no se retiran en 03 (cobros de Ventas) ni en 09 (movimientos de Ventas/Compras).
- Probado en copia local (03): al recibir una foto de Ventas vacía quedan los 21 movimientos e ingresos S/ 28,580.55. 09: lógica corregida; en mi entorno guardar tras cargar ejemplos vacía la pantalla por otra causa (en revisión), así que no se pudo comprobar de punta a punta.
- Gráfico de Ventas en blanco: los ejemplos usaban «Tienda/En línea» y la empresa «Salón/Delivery» (todo en cero); ya corregido el 2-dic. Gráficos de Compras y Caja en blanco: no reproducido, pendiente.

## 2026-12-02 · Versión celular, grupo 1 (solo pantallas de 640 px o menos; computadora sin cambios)
En `mypecar-mobile.js`, para Ventas (01), Compras (02) y Caja y Bancos (03):
- Las listas (Registro, Últimas ventas/compras/movimientos, Cobros, Maestro de proveedores, Principales clientes) se ven como tarjetas, sin deslizar de lado; editar/borrar con zona táctil de 44 px.
- Las cifras del Panel van en 2 columnas.
- «Registrar …» pasa a ser la 2.ª pestaña; atajos en 2 columnas; el tutorial «(a la derecha)» se oculta en celular.
- Exportar/imprimir/conciliar quedan plegados en «Herramientas».
En todos los módulos (celular): avisos de prueba gratuita y de datos de ejemplo en franja delgada, dentro del flujo (ya no tapan), margen inferior para el Asistente, casillas de 22 px, encabezado 6 px más bajo por recuadro.
Probado en copia local con datos de ejemplo (412 px y 1280 px): en computadora las tablas, filas y avisos siguen igual; sin errores de consola en los 9 módulos. Pendiente: probar en el teléfono real (Chrome).

## 2026-12-02 · Versión celular, grupo 2 (solo celular; computadora sin cambios)
En `mypecar-mobile.js` (Ventas, Compras y Caja y Bancos):
- Barra inferior (Panel · Registrar · Registro/Movimientos · Más) con hoja «Más» para el resto de pestañas; se oculta con el celular de lado.
- Maestros de Clientes y Proveedores: la lista primero; el formulario se abre con «+ Nuevo» o al editar; «Reconstruir/Reparar nombres» dentro de «Herramientas».
- Asiento Resumen como tarjetas (sin ceros ni rojo/verde de Debe/Haber).
- Formularios con columnas que se adaptan al ancho (1, 2 o más).
- Gráficos: se actualizan solos si quedaron vacíos tras cargar datos, y si no hay datos muestran un aviso en vez de un cuadro en blanco.
- Asistente como botón redondo arriba de la barra.
- Adaptación a tamaños: 320–360 px compacto, 390–430 px, 520–640 px (cifras en 3 columnas) y celular de lado (cifras en 4 columnas, sin barra inferior).
Probado en copia local a 320, 360, 390, 430, 600 px y de lado, sin desbordes ni errores; computadora sin cambios. Pendiente: probar en teléfonos reales.

## 2026-12-02 · Versión celular, grupo 3 (solo celular; computadora sin cambios)
En `mypecar-mobile.js` (Ventas, Compras, Caja):
- Barra fija en el formulario de Registrar con el total (o la diferencia en Caja) y el botón «Registrar» (usa el mismo envío del formulario, con sus validaciones).
- Ventas: la cuenta contable se completa sola con 701 en celular y queda plegada («Cuenta contable: 701 · cambiar»); si falta, se abre sola al validar.
- Ajustes en acordeones (la primera sección abierta).
- «Consultar en SUNAT» con texto en el botón de la lupa; se oculta el aviso largo «SUNAT no permite autocompletar…»; botón «Seleccionar archivo» con la marca; en Caja el botón principal es verde.
Probado en copia local (390 px y 1280 px). Pendiente: guardar una venta real desde el celular (mi entorno no guarda en la nube).

## 2026-12-02 · Versión celular, Libro Diario (04) (solo celular; computadora sin cambios)
En `mypecar-mobile.js` (ahora también para el Libro Diario):
- Barra inferior (Panel · Registrar · Diario · Más; «Más» lista las 21 pestañas) y barra de diferencia + «Registrar» en el formulario de asiento.
- Libro Diario, Asientos por recibir, Últimos asientos, Cuentas con mayor movimiento, Mayor y Balance de comprobación como tarjetas (sin deslizar de lado; Debe/Haber en etiquetas neutras).
- Líneas del asiento (cuenta, centro de costo, Debe, Haber) en tarjetas de 3 columnas con etiquetas.
- Control de cierre en 2 columnas; exportar/imprimir plegados en «Herramientas»; textos largos de ayuda ocultos en celular.
Probado en copia local (390 px y 1280 px). Pendiente: probar en teléfono real.

## 2026-12-02 · Versión celular, Personal (05) y Gastos Reparados (04); ejemplo de trabajadores
- Celular (solo pantallas ≤ 640 px y celular de lado): Personal con barra inferior (Panel · Ficha · Planilla · Más), todas sus listas como tarjetas con etiquetas (Planilla Mensual por trabajador con sus campos editables, CTS, Gratificación, Vacaciones, Renta 5ta, Contratos, Locadores, Recibos); Gastos Reparados (04) como tarjetas y con el aviso largo resumido.
- Datos de ejemplo: los 2 trabajadores ingresan el primer día del primer mes de los 3 que cubre el ejemplo (antes ingresaban 8 meses atrás y la pestaña 5ta Categoría avisaba «sin planilla» por meses que el ejemplo no tiene). Comprobado con la prueba de coherencia entre módulos: 18/18 en OK (planilla neta 2,212.41; cargas 559.46; etc.).
Computadora sin cambios (comprobado en copia local). Pendiente: probar en teléfono real.

## 2026-12-03 · Celular: encabezado que se recoge al bajar (todos los módulos)
En `mypecar-mobile.js`: en pantallas ≤ 640 px el encabezado queda «pegado» arriba con su parte superior (logo, título, recuadros de sede/RUC/periodo/nube) hacia afuera; al bajar solo queda fija la franja de pestañas y al volver arriba reaparece completo. Sin saltos de contenido (se usa posición «sticky» con desplazamiento calculado). Para eso el `body` usa `overflow-x: clip`. Probado en los 9 módulos a 390 px (sin desbordes ni errores) y a 1280 px (computadora sin cambios).

## 2026-12-10 · Encabezados iguales en los 10 módulos (escritorio)
En `mypecar-login.js` (bloque «Encabezado uniforme») y `mypecar-mobile.js`:
- Recuadros (Sede, RUC, Periodo, Nube) con el mismo fondo, borde y letras claras en todos los módulos; el selector de periodo ya no va en amarillo y su lista desplegable tiene fondo blanco y letra oscura (antes amarillo sobre blanco en 01–04 y gris en 05–06).
- Personal y Activos Fijos: el selector de periodo va dentro de un recuadro con su etiqueta «Periodo activo» (como Ventas…). Producción: textos y orden iguales («Periodo activo», «Guardado en la nube»; antes «Periodo» y «Nube» y en otro orden). Producción también recibe el encabezado uniforme (antes la ruta `108 10` quedaba fuera).
- Mismo ancho y márgenes del encabezado; subtítulos sueltos ocultos; pestañas de Personal, Activos, Reportes y Auditoría en la misma franja oscura y con la pestaña activa blanca, como en los demás.
- Celular: letras del selector en blanco (antes amarillas).
Probado en copia local (1366 px y 390 px) en los 10 módulos. Pendiente: verlo en pantalla real con el login activo.

## 2026-12-10 · Selector de periodo con menú propio (escritorio)
En `mypecar-login.js`: con mouse y pantalla ancha, al tocar el selector de periodo del encabezado se abre un menú propio (mismo estilo que «Cambiar de empresa»: fondo blanco, esquinas redondeadas, periodo actual con ✓), en vez de la lista nativa de Windows. El `<select>` sigue guardando el valor y dispara su mismo cambio; funciona con teclado (Enter, flechas, Esc). En celular se usa el selector del teléfono. Probado en copia local en Ventas, Personal y Producción.

## 2026-12-10 · Menú de periodo más liviano
El menú propio del selector de periodo (`mypecar-login.js`) ahora va sin negrita ni mayúsculas («2026 - Diciembre»), con letra de 13 px, filas más bajas y menos ancho. Solo cambia el aspecto; el valor y el cambio de periodo siguen igual.

## 2026-12-10 — Pestañas de los módulos en una sola línea (escritorio)
- `mypecar-login.js`: en pantallas ≥641 px la barra de pestañas de los 10 módulos ya no se parte en 2 líneas. Si no caben, las últimas pasan al menú «Más ▾» (penúltima) y «← Módulos» queda siempre última. Son los mismos botones (mismos ids/acciones). Celular sin cambios. Probado en 1366 y 1100 px en los 10 módulos (pendiente: ver con login real).

## Correos de acceso (11-dic-2026)
- SMTP propio en Supabase Auth: Resend (`smtp.resend.com`, puerto 465), remitente `no-reply@auth.mypecar.net.pe`, nombre "MYPECAR PLUS". Dominio `auth.mypecar.net.pe` verificado en Resend (región São Paulo) con DKIM, SPF y DMARC en Cloudflare.
- Antes se usaba el servidor de pruebas de Supabase, que solo entrega a las direcciones del equipo del proyecto.
- Plantillas en `supabase/email-templates/` (ver su `LEEME.md`). Se pegan a mano en Authentication, Email Templates; este repositorio es la copia de referencia.
- Las funciones `avisar` y `recordatorios-prueba` también usan Resend (secretos `RESEND_API_KEY` y `RESEND_FROM`); sin `RESEND_FROM` salen desde `onboarding@resend.dev`.
