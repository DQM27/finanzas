import { ErrorDominio } from './errores';
import { type FechaISO, fechaISO } from './fecha';

/**
 * Periodo de pago de planilla: el corte (días trabajados que entran en este
 * pago), la fecha límite para reportar extras y la fecha de pago.
 *
 * La quincena de GASTO no es el corte: va desde la fecha de pago hasta el día
 * anterior al siguiente pago. Así se planifica con la plata que ya llegó.
 */
export interface PeriodoPago {
  readonly id: string;
  readonly anio: number;
  readonly mes: number;
  readonly quincena: 1 | 2;
  readonly inicioCorte: FechaISO;
  readonly finCorte: FechaISO;
  readonly reportarAntes: FechaISO;
  readonly fechaPago: FechaISO;
  /** false = estimado; se reemplaza cuando sale el calendario oficial. */
  readonly oficial: boolean;
}

export interface Quincena {
  readonly periodo: PeriodoPago;
  /** Fecha de pago de este periodo. */
  readonly desde: FechaISO;
  /** Día anterior al siguiente pago; null si el calendario no tiene el siguiente. */
  readonly hasta: FechaISO | null;
  readonly anterior: PeriodoPago | null;
  readonly siguiente: PeriodoPago | null;
}

export function crearPeriodo(datos: Omit<PeriodoPago, 'quincena'> & { quincena: number }): PeriodoPago {
  if (datos.quincena !== 1 && datos.quincena !== 2) {
    throw new ErrorDominio('PERIODO_INVALIDO', 'La quincena es 1 o 2');
  }
  if (datos.mes < 1 || datos.mes > 12) throw new ErrorDominio('PERIODO_INVALIDO', 'Mes inválido');
  const fechas = [datos.inicioCorte, datos.finCorte, datos.reportarAntes, datos.fechaPago].map(fechaISO);
  for (let i = 1; i < fechas.length; i++) {
    if (fechas[i]! < fechas[i - 1]!) {
      throw new ErrorDominio(
        'PERIODO_INVALIDO',
        'Las fechas deben ir en orden: inicio del corte ≤ fin del corte ≤ reportar antes de ≤ pago',
      );
    }
  }
  return { ...datos, quincena: datos.quincena };
}

const ordenar = (periodos: readonly PeriodoPago[]) =>
  [...periodos].sort((a, b) => a.fechaPago.localeCompare(b.fechaPago));

/** Día anterior a una fecha ISO. */
export function diaAnterior(fecha: FechaISO): FechaISO {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const f = new Date(Date.UTC(a, m - 1, d - 1));
  return f.toISOString().slice(0, 10) as FechaISO;
}

function quincenaEn(ordenados: readonly PeriodoPago[], i: number): Quincena {
  const periodo = ordenados[i]!;
  const siguiente = ordenados[i + 1] ?? null;
  return {
    periodo,
    desde: periodo.fechaPago,
    hasta: siguiente ? diaAnterior(siguiente.fechaPago) : null,
    anterior: ordenados[i - 1] ?? null,
    siguiente,
  };
}

/**
 * La quincena de gasto que contiene una fecha: la del último pago en o antes
 * de esa fecha. Null si la fecha es anterior a todo el calendario.
 */
export function quincenaQueContiene(periodos: readonly PeriodoPago[], fecha: FechaISO): Quincena | null {
  const ordenados = ordenar(periodos);
  let indice = -1;
  for (let i = 0; i < ordenados.length; i++) {
    if (ordenados[i]!.fechaPago <= fecha) indice = i;
    else break;
  }
  return indice >= 0 ? quincenaEn(ordenados, indice) : null;
}

export function quincenaDePeriodo(periodos: readonly PeriodoPago[], periodoId: string): Quincena | null {
  const ordenados = ordenar(periodos);
  const i = ordenados.findIndex((p) => p.id === periodoId);
  return i >= 0 ? quincenaEn(ordenados, i) : null;
}
