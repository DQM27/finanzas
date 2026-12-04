import { Dinero, type Moneda } from './dinero';
import { ErrorDominio } from './errores';
import type { FechaISO } from './fecha';

export type TipoCuenta = 'activo' | 'deuda';

/**
 * Activo: lugar donde vive el dinero (BAC).
 * Deuda: obligación con un acreedor (Instacredit, un amigo, la agencia de la moto).
 *
 * El saldo de apertura es el punto de partida: lo que había (activo) o lo que
 * se debía (deuda) en la fecha de apertura. Desde ahí, todo lo cambian los movimientos.
 */
export interface Cuenta {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: TipoCuenta;
  readonly moneda: Moneda;
  /** Solo en deudas. */
  readonly acreedor: string | null;
  readonly saldoApertura: Dinero;
  readonly fechaApertura: FechaISO;
  readonly archivada: boolean;
}

export interface DatosNuevaCuenta {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: TipoCuenta;
  readonly moneda: Moneda;
  readonly acreedor?: string | null;
  readonly saldoApertura: Dinero;
  readonly fechaApertura: FechaISO;
}

const LARGO_MAXIMO = 60;

export function crearCuenta(datos: DatosNuevaCuenta): Cuenta {
  const nombre = textoValido(datos.nombre, 'NOMBRE_INVALIDO', 'El nombre');
  const acreedor = datos.acreedor?.trim() || null;

  if (datos.tipo === 'deuda' && !acreedor) {
    throw new ErrorDominio('ACREEDOR_INVALIDO', 'Una deuda necesita un acreedor (a quién se le debe)');
  }
  if (datos.tipo === 'activo' && acreedor) {
    throw new ErrorDominio('ACREEDOR_INVALIDO', 'Una cuenta de activo no tiene acreedor');
  }
  if (acreedor) textoValido(acreedor, 'ACREEDOR_INVALIDO', 'El acreedor');

  if (datos.saldoApertura.moneda !== datos.moneda) {
    throw new ErrorDominio('MONEDA_DISTINTA', 'El saldo de apertura debe estar en la moneda de la cuenta');
  }
  if (datos.saldoApertura.esNegativo()) {
    throw new ErrorDominio('MONTO_INVALIDO', 'El saldo de apertura no puede ser negativo');
  }

  return {
    id: datos.id,
    nombre,
    tipo: datos.tipo,
    moneda: datos.moneda,
    acreedor,
    saldoApertura: datos.saldoApertura,
    fechaApertura: datos.fechaApertura,
    archivada: false,
  };
}

export function archivarCuenta(cuenta: Cuenta): Cuenta {
  return { ...cuenta, archivada: true };
}

function textoValido(
  valor: string,
  codigo: 'NOMBRE_INVALIDO' | 'ACREEDOR_INVALIDO',
  campo: string,
): string {
  const limpio = valor.trim();
  if (limpio.length === 0 || limpio.length > LARGO_MAXIMO) {
    throw new ErrorDominio(codigo, `${campo} debe tener entre 1 y ${LARGO_MAXIMO} caracteres`);
  }
  return limpio;
}
