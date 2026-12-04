import { ErrorDominio } from './errores';

/**
 * Fecha calendario sin hora (YYYY-MM-DD). Un movimiento ocurre "el 15",
 * no "el 15 a las 18:00 UTC": usar Date provocaría saltos de día por zona horaria.
 * El formato ISO permite comparar fechas como texto.
 */
export type FechaISO = string & { readonly __marca: 'FechaISO' };

const PATRON = /^(\d{4})-(\d{2})-(\d{2})$/;

export function fechaISO(valor: string): FechaISO {
  const m = PATRON.exec(valor);
  if (!m) {
    throw new ErrorDominio('FECHA_INVALIDA', `Fecha inválida: "${valor}" (se espera AAAA-MM-DD)`);
  }
  const [, a, mes, d] = m.map(Number) as [number, number, number, number];
  const comprobada = new Date(Date.UTC(a, mes - 1, d));
  if (
    comprobada.getUTCFullYear() !== a ||
    comprobada.getUTCMonth() !== mes - 1 ||
    comprobada.getUTCDate() !== d
  ) {
    throw new ErrorDominio('FECHA_INVALIDA', `La fecha ${valor} no existe`);
  }
  return valor as FechaISO;
}

/** Fecha de hoy en Costa Rica, sin importar la zona del dispositivo. */
export function hoyEnCostaRica(ahora: Date = new Date()): FechaISO {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
  return fechaISO(partes);
}
