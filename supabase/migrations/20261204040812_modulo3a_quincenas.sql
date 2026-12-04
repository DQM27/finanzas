-- =====================================================================
-- Módulo 3A · Calendario de pagos e ingresos esperados
--
-- Principios:
--   * La quincena de gasto va de pago a pago: desde la fecha de pago de un
--     periodo hasta el día anterior al siguiente pago.
--   * El calendario (cortes y pagos) es configuración, no dinero.
--   * Plan ≠ realidad: los ingresos esperados son un plan; lo recibido son
--     los movimientos. Se comparan, nunca se mezclan.
--   * Un ingreso esperado entra a una cuenta de activo y lleva una categoría
--     de ingreso; la moneda la da la cuenta.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Calendario de pagos
-- ---------------------------------------------------------------------
create table public.periodos_pago (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  anio            smallint not null,
  mes             smallint not null,
  quincena        smallint not null,
  inicio_corte    date not null,
  fin_corte       date not null,
  reportar_antes  date not null,
  fecha_pago      date not null,
  oficial         boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint periodos_mes_valido check (mes between 1 and 12),
  constraint periodos_quincena_valida check (quincena in (1, 2)),
  constraint periodos_anio_valido check (anio between 2000 and 2100),
  constraint periodos_fechas_ordenadas
    check (inicio_corte <= fin_corte and fin_corte <= reportar_antes and reportar_antes <= fecha_pago),
  constraint periodos_unico unique (usuario_id, anio, mes, quincena),
  constraint periodos_pago_unico unique (usuario_id, fecha_pago),
  constraint periodos_id_usuario_unico unique (id, usuario_id)
);

comment on table public.periodos_pago is
  'Calendario de cortes y pagos de planilla. La quincena de gasto va de un pago al día anterior del siguiente.';

create trigger periodos_actualizado_en
  before update on public.periodos_pago
  for each row execute function private.tocar_actualizado_en();

-- ---------------------------------------------------------------------
-- Ingresos esperados
-- ---------------------------------------------------------------------
create table public.ingresos_fijos (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre          text not null,
  categoria_id    uuid not null,
  cuenta_id       uuid not null,
  monto           bigint not null,
  quincena        smallint,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint fijos_nombre_valido check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60),
  constraint fijos_monto_positivo check (monto > 0),
  constraint fijos_quincena_valida check (quincena is null or quincena in (1, 2)),
  constraint fijos_categoria_fk foreign key (categoria_id, usuario_id)
    references public.categorias (id, usuario_id) on delete restrict,
  constraint fijos_cuenta_fk foreign key (cuenta_id, usuario_id)
    references public.cuentas (id, usuario_id) on delete restrict
);

comment on table public.ingresos_fijos is
  'Ingresos que se esperan cada quincena (quincena null = ambas). Monto en céntimos de la moneda de la cuenta.';

create table public.ingresos_puntuales (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  periodo_id      uuid not null,
  nombre          text not null,
  categoria_id    uuid not null,
  cuenta_id       uuid not null,
  monto           bigint not null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint puntuales_nombre_valido check (nombre = btrim(nombre) and char_length(nombre) between 1 and 60),
  constraint puntuales_monto_positivo check (monto > 0),
  constraint puntuales_periodo_fk foreign key (periodo_id, usuario_id)
    references public.periodos_pago (id, usuario_id) on delete cascade,
  constraint puntuales_categoria_fk foreign key (categoria_id, usuario_id)
    references public.categorias (id, usuario_id) on delete restrict,
  constraint puntuales_cuenta_fk foreign key (cuenta_id, usuario_id)
    references public.cuentas (id, usuario_id) on delete restrict
);

comment on table public.ingresos_puntuales is 'Ingresos esperados en una sola quincena (aguinaldo, un aporte extraordinario).';

create index fijos_usuario_idx on public.ingresos_fijos (usuario_id);
create index puntuales_periodo_idx on public.ingresos_puntuales (periodo_id);

create trigger fijos_actualizado_en
  before update on public.ingresos_fijos
  for each row execute function private.tocar_actualizado_en();
create trigger puntuales_actualizado_en
  before update on public.ingresos_puntuales
  for each row execute function private.tocar_actualizado_en();

-- Categoría de ingreso y cuenta de activo
create function private.validar_ingreso_esperado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  tipo_cat public.tipo_categoria;
  tipo_cta public.tipo_cuenta;
begin
  select g.tipo into tipo_cat
  from public.categorias c join public.grupos_categoria g on g.id = c.grupo_id
  where c.id = new.categoria_id;

  if tipo_cat <> 'ingreso' then
    raise exception 'Un ingreso esperado necesita una categoría de ingreso'
      using errcode = 'P0001', hint = 'CATEGORIA_INCOHERENTE';
  end if;

  select tipo into tipo_cta from public.cuentas where id = new.cuenta_id;
  if tipo_cta <> 'activo' then
    raise exception 'Un ingreso esperado solo puede entrar a una cuenta de activo'
      using errcode = 'P0001', hint = 'INGRESO_A_DEUDA';
  end if;

  return new;
end;
$$;

create trigger fijos_validar
  before insert or update on public.ingresos_fijos
  for each row execute function private.validar_ingreso_esperado();
create trigger puntuales_validar
  before insert or update on public.ingresos_puntuales
  for each row execute function private.validar_ingreso_esperado();

-- ---------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------
alter table public.periodos_pago enable row level security;
alter table public.ingresos_fijos enable row level security;
alter table public.ingresos_puntuales enable row level security;

revoke all on public.periodos_pago, public.ingresos_fijos, public.ingresos_puntuales from anon;
grant select, insert, update, delete on public.periodos_pago, public.ingresos_fijos, public.ingresos_puntuales
  to authenticated;

create policy periodos_select on public.periodos_pago for select to authenticated using (usuario_id = (select auth.uid()));
create policy periodos_insert on public.periodos_pago for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy periodos_update on public.periodos_pago for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy periodos_delete on public.periodos_pago for delete to authenticated using (usuario_id = (select auth.uid()));

create policy fijos_select on public.ingresos_fijos for select to authenticated using (usuario_id = (select auth.uid()));
create policy fijos_insert on public.ingresos_fijos for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy fijos_update on public.ingresos_fijos for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy fijos_delete on public.ingresos_fijos for delete to authenticated using (usuario_id = (select auth.uid()));

create policy puntuales_select on public.ingresos_puntuales for select to authenticated using (usuario_id = (select auth.uid()));
create policy puntuales_insert on public.ingresos_puntuales for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy puntuales_update on public.ingresos_puntuales for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy puntuales_delete on public.ingresos_puntuales for delete to authenticated using (usuario_id = (select auth.uid()));
