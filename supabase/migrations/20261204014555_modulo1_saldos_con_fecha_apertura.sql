-- La vista expone todos los campos de la cuenta para que el adaptador
-- construya la entidad completa sin una segunda consulta.
create or replace view public.saldos_cuentas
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
  end::bigint as saldo,
  c.fecha_apertura
from public.cuentas c
left join totales t on t.cuenta_id = c.id;
