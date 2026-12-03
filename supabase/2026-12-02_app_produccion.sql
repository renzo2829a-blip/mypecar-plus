-- MYPECAR PLUS — habilitar la app 10 Produccion en app_config
-- Fecha: 2 de diciembre de 2026
--
-- Por que hace falta: la tabla app_config tiene un CHECK con la lista cerrada de las
-- 9 apps. Mientras 'produccion' no este en esa lista, la app 10 no puede guardar nada
-- en la nube (todo intento de upsert es rechazado por la base de datos).
--
-- Que hace: reemplaza ese CHECK por otro identico mas 'produccion'.
-- No borra tablas, ni filas, ni politicas. No toca RLS ni auth.users.
-- Respaldo verificado antes de aplicar: app_config_respaldo, foto del 2026-12-02 05:30 UTC.

alter table public.app_config drop constraint if exists app_config_app_check;

alter table public.app_config add constraint app_config_app_check
  check (app = any (array[
    'ventas','compras','caja','diario','personal',
    'activos','inventario','reportes','auditoria','produccion'
  ]));

-- Verificacion posterior:
-- select pg_get_constraintdef(oid) from pg_constraint
-- where conrelid = 'public.app_config'::regclass and conname = 'app_config_app_check';
