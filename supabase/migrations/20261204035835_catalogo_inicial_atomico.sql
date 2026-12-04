-- =====================================================================
-- Catálogo inicial atómico
--
-- Antes la app creaba el catálogo con ~24 inserciones separadas: si la
-- página se recargaba a mitad, quedaba incompleto, y dos arranques
-- simultáneos podían chocar. Esta función lo crea en UNA transacción:
-- todo o nada. El bloqueo por usuario serializa intentos concurrentes y
-- solo actúa si la persona todavía no tiene grupos (idempotente).
--
-- El contenido del catálogo lo decide el dominio (TypeScript) y llega como
-- JSON; la función solo garantiza atomicidad. SECURITY INVOKER: corre con
-- los permisos y la RLS de quien la llama.
-- =====================================================================
create function public.crear_catalogo_inicial(p_grupos jsonb)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  g jsonb;
  c jsonb;
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Se requiere sesión' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('catalogo_inicial:' || uid::text, 0));

  if exists (select 1 from public.grupos_categoria where usuario_id = uid) then
    return false;
  end if;

  for g in select * from jsonb_array_elements(p_grupos) loop
    insert into public.grupos_categoria (id, nombre, tipo, orden)
    values ((g->>'id')::uuid, g->>'nombre', (g->>'tipo')::public.tipo_categoria, (g->>'orden')::smallint);

    for c in select * from jsonb_array_elements(g->'categorias') loop
      insert into public.categorias (id, grupo_id, nombre, naturaleza, orden)
      values ((c->>'id')::uuid, (g->>'id')::uuid, c->>'nombre',
              (c->>'naturaleza')::public.naturaleza_gasto, (c->>'orden')::smallint);
    end loop;
  end loop;

  return true;
end;
$$;

comment on function public.crear_catalogo_inicial(jsonb) is
  'Crea el catálogo inicial en una sola transacción, solo si el usuario no tiene grupos.';

revoke all on function public.crear_catalogo_inicial(jsonb) from public, anon;
grant execute on function public.crear_catalogo_inicial(jsonb) to authenticated;
