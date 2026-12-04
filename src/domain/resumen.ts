import type { Categoria, Grupo, Naturaleza } from './categoria';
import { Dinero, type Moneda } from './dinero';
import type { FechaISO } from './fecha';
import type { Movimiento } from './movimiento';

/**
 * Resumen de un periodo: cuánto entró, cuánto se gastó, en qué grupos y
 * cuánto fue necesidad frente a gusto. Por moneda: ₡ y $ no se mezclan.
 * Las transferencias no cuentan: mover plata entre cuentas propias no es
 * ingreso ni gasto.
 */
export interface GastoPorGrupo {
  readonly grupo: Grupo;
  readonly monto: Dinero;
  /** Porcentaje del gasto total de esa moneda, de 0 a 100 (redondeado a 1 decimal). */
  readonly porcentaje: number;
}

export interface ResumenPeriodo {
  readonly moneda: Moneda;
  readonly ingresos: Dinero;
  readonly gastos: Dinero;
  readonly porGrupo: readonly GastoPorGrupo[];
  readonly porNaturaleza: Readonly<Record<Naturaleza, Dinero>>;
}

export function resumirPeriodo(
  movimientos: readonly Movimiento[],
  categorias: readonly Categoria[],
  grupos: readonly Grupo[],
  desde: FechaISO,
  hasta: FechaISO,
): ResumenPeriodo[] {
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const grupoPorId = new Map(grupos.map((g) => [g.id, g]));

  interface Acumulado { ingresos: number; gastos: number; porGrupo: Map<string, number>; necesidad: number; gusto: number }
  const porMoneda = new Map<Moneda, Acumulado>();
  const acumulado = (m: Moneda): Acumulado => {
    let a = porMoneda.get(m);
    if (!a) {
      a = { ingresos: 0, gastos: 0, porGrupo: new Map(), necesidad: 0, gusto: 0 };
      porMoneda.set(m, a);
    }
    return a;
  };

  for (const m of movimientos) {
    if (m.fecha < desde || m.fecha > hasta || m.tipo === 'transferencia') continue;
    const a = acumulado(m.monto.moneda);
    if (m.tipo === 'ingreso') {
      a.ingresos += m.monto.centimos;
      continue;
    }
    a.gastos += m.monto.centimos;
    const categoria = categoriaPorId.get(m.categoriaId);
    if (!categoria) continue;
    a.porGrupo.set(categoria.grupoId, (a.porGrupo.get(categoria.grupoId) ?? 0) + m.monto.centimos);
    if (categoria.naturaleza) a[categoria.naturaleza] += m.monto.centimos;
  }

  return [...porMoneda].map(([moneda, a]) => ({
    moneda,
    ingresos: Dinero.deCentimos(a.ingresos, moneda),
    gastos: Dinero.deCentimos(a.gastos, moneda),
    porGrupo: [...a.porGrupo]
      .flatMap(([grupoId, centimos]) => {
        const grupo = grupoPorId.get(grupoId);
        return grupo
          ? [{ grupo, monto: Dinero.deCentimos(centimos, moneda),
               porcentaje: a.gastos ? Math.round((centimos / a.gastos) * 1000) / 10 : 0 }]
          : [];
      })
      .sort((x, y) => y.monto.centimos - x.monto.centimos),
    porNaturaleza: {
      necesidad: Dinero.deCentimos(a.necesidad, moneda),
      gusto: Dinero.deCentimos(a.gusto, moneda),
    },
  }));
}

/** Primer y último día del mes de una fecha. */
export function mesDe(fecha: FechaISO): { desde: FechaISO; hasta: FechaISO } {
  const [a, m] = fecha.split('-').map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { desde: `${a}-${mm}-01` as FechaISO, hasta: `${a}-${mm}-${String(ultimo).padStart(2, '0')}` as FechaISO };
}
