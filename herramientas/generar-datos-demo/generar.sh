#!/bin/sh
# Regenera mypecar-demo-datos.js ejecutando el código real de cada módulo. Desde la raíz del repositorio:
#   MPS_SUPABASE_JS=/ruta/a/supabase.js sh herramientas/generar-datos-demo/generar.sh
set -e
RAIZ=$(cd "$(dirname "$0")/../.." && pwd)
export MPS_APP_DIR=$(mktemp -d)
for f in "$RAIZ"/108*.html; do sed -E 's/ integrity="[^"]*"//g; s/ crossorigin="[^"]*"//g' "$f" > "$MPS_APP_DIR/$(basename "$f")"; done
cp "$RAIZ"/mypecar-*.js "$MPS_APP_DIR/"
cd "$RAIZ/herramientas/generar-datos-demo"
node gen_all.js        # etapas/*.json (01, 02, 05, 06, 03, 09, 04)
node congelar.js       # escribe ../../mypecar-demo-datos.js
node coherencia.js     # verifica que los módulos coincidan entre sí (debe decir OK en todo)
