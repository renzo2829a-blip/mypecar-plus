-- Aplicada el 1-dic-2026 (migraciones guardar_mi_nombre y guardar_mi_nombre_sin_etiquetas). Función NUEVA.
-- Cada usuario cambia SOLO su propio empresa_usuarios.nombre_mostrado (auth.uid()); no toca roles, permisos ni a otros usuarios.
-- Para revertir: drop function public.guardar_mi_nombre(uuid, text);
create or replace function public.guardar_mi_nombre(p_empresa_id uuid, p_nombre text)
returns text
language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v text;
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  v := nullif(btrim(regexp_replace(regexp_replace(left(coalesce(p_nombre, ''), 60), '<[^>]*>', '', 'g'), '[<>[:cntrl:]]', '', 'g')), '');
  update public.empresa_usuarios set nombre_mostrado = v
   where empresa_id = p_empresa_id and user_id = auth.uid();
  if not found then raise exception 'no eres miembro de esa empresa'; end if;
  return v;
end;
$$;
revoke all on function public.guardar_mi_nombre(uuid, text) from public, anon;
grant execute on function public.guardar_mi_nombre(uuid, text) to authenticated;
