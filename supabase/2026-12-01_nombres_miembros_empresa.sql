-- Aplicada el 1-dic-2026 (migración nombres_miembros_empresa). Función NUEVA, solo lectura. No toca datos.
-- Para revertir: drop function public.nombres_miembros_empresa(uuid);
create or replace function public.nombres_miembros_empresa(p_empresa_id uuid)
returns table(user_id uuid, nombre text)
language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select eu.user_id,
         coalesce(nullif(btrim(eu.nombre_mostrado), ''), split_part(u.email, '@', 1)) as nombre
  from public.empresa_usuarios eu
  join auth.users u on u.id = eu.user_id
  where eu.empresa_id = p_empresa_id
    and public.es_miembro_de_empresa(p_empresa_id);
$$;
revoke all on function public.nombres_miembros_empresa(uuid) from public, anon;
grant execute on function public.nombres_miembros_empresa(uuid) to authenticated;
