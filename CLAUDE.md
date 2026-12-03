# MYPECAR PLUS — instrucciones para Claude Code

Sistema contable en línea para MYPEs peruanas. Son 10 apps HTML estáticas (01 Ventas, 02 Compras, 03 Caja y Bancos, 04 Libro Diario, 05 Personal, 06 Activos Fijos, 07 Reportes, 08 Auditoría, 09 Inventario, 10 Producción) más `index.html` (landing pública, es la página de inicio de mypecar.net.pe), `modulos.html` (pantalla de módulos de la aplicación, en mypecar.net.pe/modulos), `legal.html`, `mypecar-login.js`, `mypecar-sync.js`, `mypecar-mobile.js` y `mypecar-ruc-gratis.js`. Se publican en un Worker de Cloudflare en mypecar.net.pe. Los datos viven en Supabase (proyecto `byucdwgerwpoqicklycf`, plan Free, sin backups automáticos).

El dueño no programa. Explica todo en español, en lenguaje sencillo, y haz el trabajo técnico tú mismo.

## Reglas obligatorias
- Antes de cualquier cambio en la base de datos, confirma que existe un respaldo reciente y dilo.
- Nunca borres tablas ni registros. Nunca desactives RLS. Nunca toques `auth.users`.
- No borres una política sin dejar otra que la reemplace. Prohibido `USING (true)` en tablas con datos de clientes.
- No cambies `go_maestro_diario` ni `decolecta_cache` (RLS activo y sin políticas a propósito).
- Autorización permanente del dueño (20-nov-2026): cuando se actualice la aplicación y sea necesario, publica los cambios en Cloudflare (mypecar.net.pe, Worker `damp-haze-1675`) sin volver a pedir permiso. La publicación es automática: al unir un cambio a `main`, GitHub Actions (`.github/workflows/publicar-cloudflare.yml`) ejecuta `build.sh` y `wrangler deploy`. Antes de publicar prueba el cambio y confirma que el login y el cambio de empresa no se rompen; después reporta qué se publicó. Si falta acceso o falla la publicación, dilo; no improvises.
- Norma del dueño (20-nov-2026) para cuando GitHub Actions no funcione (por ejemplo, créditos agotados): no insistas con Actions ni busques otros caminos. Corre `./build.sh`, arma el `.zip` con el contenido de `dist` (el sitio completo, con los archivos en la raíz del zip), envíaselo al dueño y dile los pasos: descomprimir y subir en Cloudflare → Workers & Pages → `damp-haze-1675` → New deployment. El dueño sube el zip a Cloudflare; yo no publico por otra vía. No subas el zip al repositorio. Después pídele que revise `mypecar.net.pe` (Módulos, login y cambio de empresa con CLIENTE DEMO DOS).
- Nunca pongas claves privadas, `service_role` ni contraseñas en el código. En el frontend solo va la clave `sb_publishable_…`.
- Cada empresa solo debe ver sus propios datos (`es_miembro_de_empresa(empresa_id)`). El login y el cambio de empresa no deben romperse.
- No declares resuelto algo que no hayas probado. Distingue siempre: diagnosticado, corregido, pendiente.
- Los archivos `mypecar-sync.js` y `mypecar-login.js` deben conservar exactamente ese nombre: las 10 apps los cargan por nombre.

## Forma de trabajar
- **Norma del dueño (1-dic-2026), vale para todos los chats nuevos:** cada vez que Carlos pida una mejora, corrección o actualización de MYPECAR PLUS, Claude se conecta solo y de inmediato al repositorio de GitHub `renzo2829a-blip/mypecar-plus` (agrégalo con `add_repo` con acceso de escritura, clónalo y regístralo; no preguntes si hay conexión), hace el cambio y lo sube a `main`, que es la rama que despliega en Cloudflare. Esta cuenta de Claude también tiene conexión con Supabase (proyecto `byucdwgerwpoqicklycf`): los cambios de base de datos los hace Claude con esa conexión, siguiendo las reglas obligatorias de arriba (respaldo reciente confirmado, nada de borrar tablas o registros, RLS siempre activo).
- **Autorización expresa y permanente del dueño (1-dic-2026, confirmada en el chat):** Carlos entra a las apps solo por mypecar.net.pe, nunca por archivos HTML. Por eso TODO cambio, mejora o corrección que pida (en cualquiera de las 9 apps, la web o los JS compartidos) se hace directamente sobre este repositorio y no sobre copias subidas al chat. Claude queda autorizado, desde ahora y en todos los chats, a: (1) agregar el repo con `add_repo` con acceso de escritura sin pedir confirmación cada vez, (2) clonarlo, editarlo y subir los cambios a `main`, y (3) dejar que GitHub Actions los publique en Cloudflare. No debe pedirle a Carlos que suba, reemplace ni descargue archivos. La versión que manda siempre es la del repo (puede ser más nueva que cualquier copia subida al chat). Si el sistema bloquea la conexión de escritura, Claude lo dice y espera que Carlos la apruebe; no busca otros caminos.
- **No le ofrezcas ni le indiques a Carlos pasos manuales** (subir archivos a mano, copiar y pegar código, reemplazar archivos en el Project o en Cloudflare, ejecutar SQL él mismo). Claude hace todo el trabajo técnico. Solo si una conexión de verdad falla (sin acceso, Actions caído, error de Supabase), dilo con claridad y aplica la norma de contingencia de arriba (el `.zip`); no improvises otros caminos.
- Después de publicar, reporta en español sencillo qué se cambió y qué falta por probar (diagnosticado / corregido / pendiente).
- Primero lee y audita; después propón; después aplica.
- Cambios en la base de datos: un grupo a la vez, y vuelve a consultar el Security Advisor después de cada grupo.
- Prueba con la empresa de prueba (CLIENTE DEMO DOS), nunca con datos reales de clientes.
- Los informes se firman: CARLOS FLORES FIGUEROA.
