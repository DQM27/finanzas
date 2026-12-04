import type { Dinero, Moneda } from '../../domain/dinero';

/**
 * Presentación de montos. Un solo lugar decide cómo se ven los números:
 * miles con punto, decimales con coma, sin decimales si son ,00.
 */
const SIMBOLO: Record<Moneda, string> = { CRC: '₡', USD: '$' };

const numero = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const numeroDosDecimales = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatearCentimos(centimos: number, moneda: Moneda): string {
  const unidades = Math.abs(centimos) / 100;
  const formato = centimos % 100 === 0 ? numero : numeroDosDecimales;
  return `${centimos < 0 ? '−' : ''}${SIMBOLO[moneda]}${formato.format(unidades)}`;
}

export function formatearDinero(d: Dinero): string {
  return formatearCentimos(d.centimos, d.moneda);
}

/**
 * Convierte lo que la persona escribe en un número de unidades.
 * Acepta "232225", "232.225", "232,225", "1.250.000", "224,54", "224.54".
 *  - varios separadores iguales → son de miles
 *  - punto y coma juntos        → el último es el decimal
 *  - un solo separador con exactamente 3 dígitos después → miles
 *  - un solo separador con 1 o 2 dígitos después        → decimal
 * Devuelve null si no es un monto válido.
 */
export function interpretarMonto(texto: string): number | null {
  const limpio = texto.replace(/[\s₡$]/g, '');
  if (!/^\d[\d.,]*$/.test(limpio)) return null;

  const puntos = (limpio.match(/\./g) ?? []).length;
  const comas = (limpio.match(/,/g) ?? []).length;
  let normal: string;

  if (puntos && comas) {
    const decimal = limpio.lastIndexOf('.') > limpio.lastIndexOf(',') ? '.' : ',';
    const miles = decimal === '.' ? ',' : '.';
    normal = limpio.split(miles).join('').replace(decimal, '.');
  } else if (puntos + comas > 1) {
    normal = limpio.replace(/[.,]/g, '');
  } else if (puntos + comas === 1) {
    const [entero, fraccion = ''] = limpio.split(/[.,]/) as [string, string?];
    if (fraccion.length === 3) normal = entero + fraccion;
    else if (fraccion.length >= 1 && fraccion.length <= 2) normal = `${entero}.${fraccion}`;
    else return null;
  } else {
    normal = limpio;
  }

  const valor = Number(normal);
  return Number.isFinite(valor) ? valor : null;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
export const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto',
  'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** "Noviembre 2026 · Q2" */
export function nombrePeriodo(p: { anio: number; mes: number; quincena: number }): string {
  return `${MESES_LARGOS[p.mes - 1]} ${p.anio} · Q${p.quincena}`;
}

/** "2026-12-03" → "3 dic" (o "3 dic 2025" si no es del año en curso). */
export function formatearFecha(iso: string, anioActual = new Date().getFullYear()): string {
  const [a, m, d] = iso.split('-').map(Number) as [number, number, number];
  return `${d} ${MESES[m - 1]}${a === anioActual ? '' : ` ${a}`}`;
}
