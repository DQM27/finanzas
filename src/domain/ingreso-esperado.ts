import type { Categoria } from './categoria';
import type { Cuenta } from './cuenta';
import type { Dinero } from './dinero';
import { ErrorDominio } from './errores';
import type { PeriodoPago } from './periodo';

/**
 * Ingresos esperados: el PLAN de lo que debería entrar. Lo que de verdad
 * entra son movimientos de ingreso; el resumen de la quincena compara ambos.
 *
 *   fijo     → se repite cada quincena (quincena null = ambas, 1 o 2 = solo esa)
 *   puntual  → solo en una quincena (aguinaldo, un aporte extraordinario)
 */
export interface IngresoFijo {
  readonly id: string;
  readonly nombre: string;
  readonly categoriaId: string;
  readonly cuentaId: string;
  readonly monto: Dinero;
  readonly quincena: 1 | 2 | null;
  readonly activo: boolean;
}

export interface IngresoPuntual {
  readonly id: string;
  readonly periodoId: string;
  readonly nombre: string;
  readonly categoriaId: string;
  readonly cuentaId: string;
  readonly monto: Dinero;
}

interface DatosComunes {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: Categoria;
  readonly cuenta: Cuenta;
  readonly monto: Dinero;
}

function validarComun(d: DatosComunes): string {
  const nombre = d.nombre.trim();
  if (nombre.length === 0 || nombre.length > 60) {
    throw new ErrorDominio('NOMBRE_INVALIDO', 'El nombre debe tener entre 1 y 60 caracteres');
  }
  if (d.categoria.tipo !== 'ingreso') {
    throw new ErrorDominio('CATEGORIA_INCOHERENTE', `${d.categoria.nombre} no es una categoría de ingreso`);
  }
  if (d.categoria.archivada) {
    throw new ErrorDominio('CATEGORIA_ARCHIVADA', `La categoría ${d.categoria.nombre} está archivada`);
  }
  if (d.cuenta.tipo !== 'activo') {
    throw new ErrorDominio('INGRESO_A_DEUDA', 'Un ingreso esperado solo puede entrar a una cuenta de activo');
  }
  if (d.cuenta.archivada) throw new ErrorDominio('CUENTA_ARCHIVADA', `La cuenta ${d.cuenta.nombre} está archivada`);
  if (!d.monto.esPositivo()) throw new ErrorDominio('MONTO_INVALIDO', 'El monto debe ser mayor que cero');
  if (d.monto.moneda !== d.cuenta.moneda) {
    throw new ErrorDominio('MONEDA_DISTINTA', `La cuenta ${d.cuenta.nombre} es en ${d.cuenta.moneda}`);
  }
  return nombre;
}

export function crearIngresoFijo(d: DatosComunes & { readonly quincena: 1 | 2 | null }): IngresoFijo {
  const nombre = validarComun(d);
  return { id: d.id, nombre, categoriaId: d.categoria.id, cuentaId: d.cuenta.id, monto: d.monto,
    quincena: d.quincena, activo: true };
}

export function crearIngresoPuntual(d: DatosComunes & { readonly periodo: PeriodoPago }): IngresoPuntual {
  const nombre = validarComun(d);
  return { id: d.id, periodoId: d.periodo.id, nombre, categoriaId: d.categoria.id, cuentaId: d.cuenta.id,
    monto: d.monto };
}

/** ¿Este ingreso fijo aplica en ese periodo? */
export function aplicaEn(fijo: IngresoFijo, periodo: PeriodoPago): boolean {
  return fijo.activo && (fijo.quincena === null || fijo.quincena === periodo.quincena);
}
