-- =====================================================================
-- Módulo 1 · Cuentas y movimientos
--
-- Principios:
--   * Un solo libro de movimientos es la fuente de verdad. Los saldos se
--     calculan (vista saldos_cuentas), nunca se escriben a mano.
--   * Dinero en céntimos (bigint). Nunca decimales binarios.
--   * Cada fila pertenece a un usuario; RLS lo garantiza y las llaves
--     foráneas compuestas impiden mezclar cuentas de usuarios distintos.
--   * Las reglas del dominio se repiten aquí como defensa: aunque alguien
--     salte la app, la base de datos no acepta datos incoherentes.
--
-- Convención de saldos:
--   activo -> saldo = dinero disponible  = apertura + entradas - salidas
--   deuda  -> saldo = lo que se debe     = apertura + salidas  - entradas
--   (salir de una deuda = el acreedor puso la plata, la deuda crece;
--    entrar a una deuda = se abona, la deuda baja)
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.tipo_cuenta as enum ('activo', 'deuda');
create type public.moneda as enum ('CRC', 'USD');
create type public.tipo_movimiento as enum ('ingreso', 'gasto', 'transferencia');

-- ---------------------------------------------------------------------
-- Utilidad: mantener actualizado_en
-- ---------------------------------------------------------------------
create function private.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Cuentas
-- ---------------------------------------------------------------------
create table public.cuentas (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  nombre          text not null,
  tipo            public.tipo_cuenta not null,
  moneda          public.moneda not null default 'CRC',
  acreedor        text,
  saldo_apertura  bigint not null default 0,
  fecha_apertura  date not null,
  archivada       boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint cuentas_nombre_valido
    check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60),
  constraint cuentas_acreedor_segun_tipo
    check (
      (tipo = 'activo' and acreedor is null) or
      (tipo = 'deuda'  and acreedor is not null
                       and acreedor = btrim(acreedor)
                       and char_length(acreedor) between 1 and 60)
    ),
  constraint cuentas_saldo_apertura_no_negativo check (saldo_apertura >= 0),
  constraint cuentas_nombre_unico unique (usuario_id, nombre),
  -- Destino de las llaves foráneas compuestas de movimientos
  constraint cuentas_id_usuario_unico unique (id, usuario_id)
);

comment on table public.cuentas is
  'Lugares donde vive el dinero (activo) u obligaciones con un acreedor (deuda). Montos en céntimos.';
comment on column public.cuentas.saldo_apertura is
  'Céntimos. Activo: dinero al abrir. Deuda: lo que se debía al abrir.';

create trigger cuentas_actualizado_en
  before update on public.cuentas
  for each row execute function private.tocar_actualizado_en();

-- ---------------------------------------------------------------------
-- Movimientos
-- ---------------------------------------------------------------------
create table public.movimientos (
  id                 uuid primary key default gen_random_uuid(),
  usuario_id         uuid not null default auth.uid()
                     references auth.users (id) on delete cascade,
  fecha              date not null,
  tipo               public.tipo_movimiento not null,
  monto              bigint not null,
  cuenta_origen_id   uuid,
  cuenta_destino_id  uuid,
  monto_destino      bigint,
  descripcion        text not null default '',
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),

  constraint movimientos_monto_positivo check (monto > 0),
  constraint movimientos_monto_destino_positivo
    check (monto_destino is null or monto_destino > 0),
  constraint movimientos_descripcion_valida
    check (descripcion = btrim(descripcion) and char_length(descripcion) <= 200),
  constraint movimientos_cuentas_segun_tipo
    check (
      (tipo = 'ingreso'       and cuenta_origen_id is null     and cuenta_destino_id is not null) or
      (tipo = 'gasto'         and cuenta_origen_id is not null and cuenta_destino_id is null) or
      (tipo = 'transferencia' and cuenta_origen_id is not null and cuenta_destino_id is not null
                              and cuenta_origen_id <> cuenta_destino_id)
    ),
  constraint movimientos_monto_destino_solo_transferencia
    check (tipo = 'transferencia' or monto_destino is null),

  -- Ownership garantizado por la base: la cuenta debe ser del mismo usuario
  constraint movimientos_cuenta_origen_fk
    foreign key (cuenta_origen_id, usuario_id)
    references public.cuentas (id, usuario_id) on delete restrict,
  constraint movimientos_cuenta_destino_fk
    foreign key (cuenta_destino_id, usuario_id)
    references public.cuentas (id, usuario_id) on delete restrict
);

comment on table public.movimientos is
  'Libro único de movimientos: fuente de verdad de todos los saldos.';
comment on column public.movimientos.monto is
  'Céntimos, siempre positivo, en la moneda de la cuenta origen (o destino si es ingreso).';
comment on column public.movimientos.monto_destino is
  'Solo transferencias entre monedas distintas: monto recibido en la moneda destino.';

create index movimientos_usuario_fecha_idx on public.movimientos (usuario_id, fecha desc);
create index movimientos_cuenta_origen_idx on public.movimientos (cuenta_origen_id);
create index movimientos_cuenta_destino_idx on public.movimientos (cuenta_destino_id);

create trigger movimientos_actualizado_en
  before update on public.movimientos
  for each row execute function private.tocar_actualizado_en();

-- ---------------------------------------------------------------------
-- Reglas que cruzan filas (no caben en un CHECK)
-- ---------------------------------------------------------------------
create function private.validar_movimiento()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  o public.cuentas;
  d public.cuentas;
begin
  if new.cuenta_origen_id is not null then
    select * into o from public.cuentas where id = new.cuenta_origen_id;
  end if;
  if new.cuenta_destino_id is not null then
    select * into d from public.cuentas where id = new.cuenta_destino_id;
  end if;

  if new.tipo = 'ingreso' and d.tipo <> 'activo' then
    raise exception 'Un ingreso solo puede entrar a una cuenta de activo'
      using errcode = 'P0001', hint = 'INGRESO_A_DEUDA';
  end if;

  if new.tipo = 'transferencia' then
    if o.moneda = d.moneda then
      if new.monto_destino is not null and new.monto_destino <> new.monto then
        raise exception 'En monedas iguales el monto recibido debe ser igual al enviado'
          using errcode = 'P0001', hint = 'MONTO_DESTINO_INCOHERENTE';
      end if;
      new.monto_destino := null; -- normalizado: sin conversión no se guarda
    elsif new.monto_destino is null then
      raise exception 'Una transferencia entre monedas distintas requiere el monto recibido'
        using errcode = 'P0001', hint = 'FALTA_MONTO_DESTINO';
    end if;
  end if;

  if (o.id is not null and new.fecha < o.fecha_apertura)
     or (d.id is not null and new.fecha < d.fecha_apertura) then
    raise exception 'El movimiento es anterior a la fecha de apertura de la cuenta'
      using errcode = 'P0001', hint = 'ANTES_DE_APERTURA';
  end if;

  if tg_op = 'INSERT' and (coalesce(o.archivada, false) or coalesce(d.archivada, false)) then
    raise exception 'No se pueden registrar movimientos en una cuenta archivada'
      using errcode = 'P0001', hint = 'CUENTA_ARCHIVADA';
  end if;

  return new;
end;
$$;

create trigger movimientos_validar
  before insert or update on public.movimientos
  for each row execute function private.validar_movimiento();

-- Una cuenta con historia no puede cambiar lo que le da sentido a esa historia
create function private.proteger_cuenta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.tipo, new.moneda) is distinct from (old.tipo, old.moneda)
     and exists (select 1 from public.movimientos m
                 where m.cuenta_origen_id = old.id or m.cuenta_destino_id = old.id) then
    raise exception 'No se puede cambiar el tipo o la moneda de una cuenta con movimientos'
      using errcode = 'P0001', hint = 'CUENTA_CON_HISTORIA';
  end if;

  if new.fecha_apertura > old.fecha_apertura
     and exists (select 1 from public.movimientos m
                 where (m.cuenta_origen_id = old.id or m.cuenta_destino_id = old.id)
                   and m.fecha < new.fecha_apertura) then
    raise exception 'Hay movimientos anteriores a la nueva fecha de apertura'
      using errcode = 'P0001', hint = 'ANTES_DE_APERTURA';
  end if;

  return new;
end;
$$;

create trigger cuentas_proteger
  before update on public.cuentas
  for each row execute function private.proteger_cuenta();

-- ---------------------------------------------------------------------
-- Saldos (calculados, respetan RLS del que consulta)
-- ---------------------------------------------------------------------
create view public.saldos_cuentas
with (security_invoker = true)
as
with efectos as (
  select cuenta_destino_id as cuenta_id,
         coalesce(monto_destino, monto) as entrada,
         0::bigint as salida
  from public.movimientos
  where cuenta_destino_id is not null
  union all
  select cuenta_origen_id, 0::bigint, monto
  from public.movimientos
  where cuenta_origen_id is not null
),
totales as (
  select cuenta_id, sum(entrada)::bigint as entradas, sum(salida)::bigint as salidas
  from efectos
  group by cuenta_id
)
select
  c.id,
  c.usuario_id,
  c.nombre,
  c.tipo,
  c.moneda,
  c.acreedor,
  c.archivada,
  c.saldo_apertura,
  coalesce(t.entradas, 0)::bigint as entradas,
  coalesce(t.salidas, 0)::bigint  as salidas,
  case c.tipo
    when 'activo' then c.saldo_apertura + coalesce(t.entradas, 0) - coalesce(t.salidas, 0)
    else               c.saldo_apertura + coalesce(t.salidas, 0) - coalesce(t.entradas, 0)
  end::bigint as saldo
from public.cuentas c
left join totales t on t.cuenta_id = c.id;

comment on view public.saldos_cuentas is
  'Saldo de cada cuenta en céntimos. Activo: disponible. Deuda: lo que se debe.';

-- ---------------------------------------------------------------------
-- Seguridad: RLS y permisos
-- ---------------------------------------------------------------------
alter table public.cuentas enable row level security;
alter table public.movimientos enable row level security;

revoke all on public.cuentas, public.movimientos, public.saldos_cuentas from anon;
grant select, insert, update, delete on public.cuentas, public.movimientos to authenticated;
grant select on public.saldos_cuentas to authenticated;

create policy cuentas_select on public.cuentas
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy cuentas_insert on public.cuentas
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy cuentas_update on public.cuentas
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy cuentas_delete on public.cuentas
  for delete to authenticated using (usuario_id = (select auth.uid()));

create policy movimientos_select on public.movimientos
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy movimientos_insert on public.movimientos
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy movimientos_update on public.movimientos
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy movimientos_delete on public.movimientos
  for delete to authenticated using (usuario_id = (select auth.uid()));
