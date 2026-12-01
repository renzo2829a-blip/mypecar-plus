# Datos de ejemplo coherentes (MYPECAR PLUS)

`mypecar-demo-datos.js` (en la raíz) **no se escribe a mano**: lo genera `generar.sh` ejecutando el código REAL de cada módulo.

1. `dataset.js` — una sola fuente: empresa ficticia (comercializadora de abarrotes), 5 productos, clientes, proveedores, 3 meses de ventas y compras. Las cantidades salen de una tabla de ventas y de un stock objetivo, así el stock nunca es negativo.
2. `gen_all.js` — abre cada módulo y usa SUS funciones: 01 (asiento de ventas y movimientos de stock), 02 (asiento de compras), 05 (planilla), 06 (depreciación), 03 (caja: pagos, cobros, aportes), 09 (valorización) y 04 (cierre de existencias → costo de ventas).
3. `congelar.js` — convierte las fechas en tokens relativos (el ejemplo siempre termina en el mes activo) y escribe el archivo.
4. `coherencia.js` — prueba que 01, 02, 03, 04, 05, 06, 07 y 09 muestren cifras que se corresponden (ventas = base en 04; costo de ventas = unidades × costo; inventario de 09 = cuenta 201 del 04; por cobrar/por pagar = cuentas 121/421; planilla; depreciación…).

Los datos de ejemplo llevan `esDemo:true` y **nunca se guardan** (`mypecar-sync.js` los descarta al escribir). Ver `mypecar-demo.js`.
