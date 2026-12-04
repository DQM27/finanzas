-- =====================================================================
-- Módulo 2 · Categorías
--
-- Principios:
--   * Dos niveles: grupo (Hogar) → categoría (Luz). El tipo (gasto o
--     ingreso) vive en el grupo; la categoría lo hereda.
--   * Solo ingresos y gastos llevan categoría. Una transferencia mueve
--     dinero entre cuentas propias: no es consumo y no se categoriza.
--   * Toda categoría de gasto es "necesidad" o "gusto" (base de 50/30/20).
--   * Se archivan, no se borran: el historial nunca queda huérfano.
-- =====================================================================

create type public.tipo_categoria as enum ('gasto', 'ingreso');
create type public.naturaleza_gasto as enum ('necesidad', 'gusto');

-- ---------------------------------------------------------------------
-- Grupos
-- ---------------------------------------------------------------------
create table public.grupos_categoria (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre          text not null,
  tipo            public.tipo_categoria not null,
  orden           smallint not null default 0,
  archivado       boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint grupos_nombre_valido check (nombre = btrim(nombre) and char_length(nombre) between 1 and 40),
  constraint grupos_nombre_unico unique (usuario_id, tipo, nombre),
  constraint grupos_id_usuario_unico unique (id, usuario_id)
);

comment on table public.grupos_categoria is 'Primer nivel de clasificación (Hogar, Transporte, Ingresos…).';

create trigger grupos_actualizado_en
  before update on public.grupos_categoria
  for each row execute function private.tocar_actualizado_en();

-- ---------------------------------------------------------------------
-- Categorías
-- ---------------------------------------------------------------------
create table public.categorias (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  grupo_id        uuid not null,
  nombre          text not null,
  naturaleza      public.naturaleza_gasto,
  orden           smallint not null default 0,
  archivada       boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint categorias_nombre_valido check (nombre = btrim(nombre) and char_length(nombre) between 1 and 40),
  constraint categorias_nombre_unico unique (usuario_id, grupo_id, nombre),
  constraint categorias_id_usuario_unico unique (id, usuario_id),
  constraint categorias_grupo_fk foreign key (grupo_id, usuario_id)
    references public.grupos_categoria (id, usuario_id) on delete restrict
);

comment on table public.categorias is 'Segundo nivel (Luz, Gasolina…). Naturaleza obligatoria en gastos, nula en ingresos.';

create index categorias_grupo_idx on public.categorias (grupo_id);

create trigger categorias_actualizado_en
  before update on public.categorias
  for each row execute function private.tocar_actualizado_en();

-- Naturaleza según el tipo del grupo; un grupo no cambia de tipo si tiene categorías
create function private.validar_categoria()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tipo_grupo public.tipo_categoria;
begin
  select g.tipo into tipo_grupo from public.grupos_categoria g where g.id = new.grupo_id;

  if tipo_grupo = 'gasto' and new.naturaleza is null then
    raise exception 'Una categoría de gasto debe ser necesidad o gusto'
      using errcode = 'P0001', hint = 'NATURALEZA_REQUERIDA';
  end if;
  if tipo_grupo = 'ingreso' and new.naturaleza is not null then
    raise exception 'Una categoría de ingreso no lleva naturaleza'
      using errcode = 'P0001', hint = 'NATURALEZA_REQUERIDA';
  end if;

  return new;
end;
$$;

create trigger categorias_validar
  before insert or update on public.categorias
  for each row execute function private.validar_categoria();

create function private.proteger_grupo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tipo is distinct from old.tipo
     and exists (select 1 from public.categorias c where c.grupo_id = old.id) then
    raise exception 'No se puede cambiar el tipo de un grupo que tiene categorías'
      using errcode = 'P0001', hint = 'GRUPO_CON_CATEGORIAS';
  end if;
  return new;
end;
$$;

create trigger grupos_proteger
  before update on public.grupos_categoria
  for each row execute function private.proteger_grupo();

-- ---------------------------------------------------------------------
-- Movimientos: categoría obligatoria en ingresos y gastos
-- (la tabla está vacía al aplicar esta migración)
-- ---------------------------------------------------------------------
alter table public.movimientos
  add column categoria_id uuid,
  add constraint movimientos_categoria_fk foreign key (categoria_id, usuario_id)
    references public.categorias (id, usuario_id) on delete restrict,
  add constraint movimientos_categoria_segun_tipo
    check ((tipo = 'transferencia') = (categoria_id is null));

comment on column public.movimientos.categoria_id is
  'Obligatoria en ingresos y gastos; nula en transferencias.';

create index movimientos_categoria_idx on public.movimientos (categoria_id);

-- La categoría debe ser del mismo tipo que el movimiento y estar activa
create function private.validar_categoria_movimiento()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tipo_cat public.tipo_categoria;
  cat_archivada boolean;
begin
  if new.categoria_id is null then
    return new;
  end if;

  select g.tipo, c.archivada or g.archivado into tipo_cat, cat_archivada
  from public.categorias c
  join public.grupos_categoria g on g.id = c.grupo_id
  where c.id = new.categoria_id;

  if tipo_cat::text <> new.tipo::text then
    raise exception 'La categoría no corresponde al tipo de movimiento'
      using errcode = 'P0001', hint = 'CATEGORIA_INCOHERENTE';
  end if;

  if cat_archivada and (tg_op = 'INSERT' or new.categoria_id is distinct from old.categoria_id) then
    raise exception 'La categoría está archivada'
      using errcode = 'P0001', hint = 'CATEGORIA_ARCHIVADA';
  end if;

  return new;
end;
$$;

create trigger movimientos_validar_categoria
  before insert or update on public.movimientos
  for each row execute function private.validar_categoria_movimiento();

-- ---------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------
alter table public.grupos_categoria enable row level security;
alter table public.categorias enable row level security;

revoke all on public.grupos_categoria, public.categorias from anon;
grant select, insert, update, delete on public.grupos_categoria, public.categorias to authenticated;

create policy grupos_select on public.grupos_categoria
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy grupos_insert on public.grupos_categoria
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy grupos_update on public.grupos_categoria
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy grupos_delete on public.grupos_categoria
  for delete to authenticated using (usuario_id = (select auth.uid()));

create policy categorias_select on public.categorias
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy categorias_insert on public.categorias
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy categorias_update on public.categorias
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy categorias_delete on public.categorias
  for delete to authenticated using (usuario_id = (select auth.uid()));
