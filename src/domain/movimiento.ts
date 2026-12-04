import type { Categoria } from './categoria';
import type { Cuenta } from './cuenta';
import type { Dinero } from './dinero';
import { ErrorDominio } from './errores';
import type { FechaISO } from './fecha';

/**
 * Un movimiento es un hecho: algo que pasó con el dinero en una fecha.
 *
 *  ingreso        → entra dinero a una cuenta de activo (salario, aporte de mamá)
 *  gasto          → sale dinero de una cuenta con un fin de consumo. Si la cuenta
 *                   es una deuda, la compra quedó financiada y la deuda crece.
 *  transferencia  → dinero que cambia de lugar sin ser gasto ni ingreso:
 *                   pagar una deuda, recibir un préstamo, cambiar ₡ a $.
 *
 * Ingresos y gastos llevan categoría obligatoria; las transferencias no.
 *
 * El monto siempre es positivo; el tipo define la dirección.
 */
export type Movimiento = Ingreso | Gasto | Transferencia;

interface Base {
  readonly id: string;
  readonly fecha: FechaISO;
  readonly descripcion: string;
}

export interface Ingreso extends Base {
  readonly tipo: 'ingreso';
  readonly destinoId: string;
  readonly monto: Dinero;
  readonly categoriaId: string;
}

export interface Gasto extends Base {
  readonly tipo: 'gasto';
  readonly origenId: string;
  readonly monto: Dinero;
  readonly categoriaId: string;
}

export interface Transferencia extends Base {
  readonly tipo: 'transferencia';
  readonly origenId: string;
  readonly destinoId: string;
  /** En la moneda de la cuenta origen. */
  readonly monto: Dinero;
  /** En la moneda de la cuenta destino. Igual a `monto` si las monedas coinciden. */
  readonly montoDestino: Dinero;
}

export type DatosMovimiento =
  | { readonly tipo: 'ingreso'; readonly id: string; readonly fecha: FechaISO; readonly descripcion?: string;
      readonly destino: Cuenta; readonly monto: Dinero; readonly categoria: Categoria }
  | { readonly tipo: 'gasto'; readonly id: string; readonly fecha: FechaISO; readonly descripcion?: string;
      readonly origen: Cuenta; readonly monto: Dinero; readonly categoria: Categoria }
  | { readonly tipo: 'transferencia'; readonly id: string; readonly fecha: FechaISO; readonly descripcion?: string;
      readonly origen: Cuenta; readonly destino: Cuenta; readonly monto: Dinero; readonly montoDestino?: Dinero };

const LARGO_MAXIMO_DESCRIPCION = 200;

/**
 * Valida un movimiento contra las cuentas que toca. Recibe las cuentas
 * completas (no solo ids) porque varias reglas dependen de su estado.
 */
export function crearMovimiento(datos: DatosMovimiento): Movimiento {
  const descripcion = (datos.descripcion ?? '').trim();
  if (descripcion.length > LARGO_MAXIMO_DESCRIPCION) {
    throw new ErrorDominio(
      'DESCRIPCION_INVALIDA',
      `La descripción admite hasta ${LARGO_MAXIMO_DESCRIPCION} caracteres`,
    );
  }
  exigirPositivo(datos.monto);
  const base = { id: datos.id, fecha: datos.fecha, descripcion };

  switch (datos.tipo) {
    case 'ingreso': {
      exigirUsable(datos.destino, datos.fecha);
      if (datos.destino.tipo !== 'activo') {
        throw new ErrorDominio('INGRESO_A_DEUDA', 'Un ingreso solo puede entrar a una cuenta de activo');
      }
      exigirMoneda(datos.monto, datos.destino);
      exigirCategoria(datos.categoria, 'ingreso');
      return { ...base, tipo: 'ingreso', destinoId: datos.destino.id, monto: datos.monto,
        categoriaId: datos.categoria.id };
    }

    case 'gasto': {
      exigirUsable(datos.origen, datos.fecha);
      exigirMoneda(datos.monto, datos.origen);
      exigirCategoria(datos.categoria, 'gasto');
      return { ...base, tipo: 'gasto', origenId: datos.origen.id, monto: datos.monto,
        categoriaId: datos.categoria.id };
    }

    case 'transferencia': {
      const { origen, destino } = datos;
      if (origen.id === destino.id) {
        throw new ErrorDominio('MISMA_CUENTA', 'Origen y destino deben ser cuentas distintas');
      }
      exigirUsable(origen, datos.fecha);
      exigirUsable(destino, datos.fecha);
      exigirMoneda(datos.monto, origen);

      let montoDestino: Dinero;
      if (origen.moneda === destino.moneda) {
        if (datos.montoDestino && !datos.montoDestino.esIgual(datos.monto)) {
          throw new ErrorDominio(
            'MONTO_DESTINO_INCOHERENTE',
            'En monedas iguales el monto recibido debe ser igual al enviado',
          );
        }
        montoDestino = datos.monto;
      } else {
        if (!datos.montoDestino) {
          throw new ErrorDominio(
            'FALTA_MONTO_DESTINO',
            `Indica cuánto se recibió en ${destino.moneda} (cambio de moneda)`,
          );
        }
        exigirPositivo(datos.montoDestino);
        exigirMoneda(datos.montoDestino, destino);
        montoDestino = datos.montoDestino;
      }

      return {
        ...base,
        tipo: 'transferencia',
        origenId: origen.id,
        destinoId: destino.id,
        monto: datos.monto,
        montoDestino,
      };
    }
  }
}

/** Ids de las cuentas que toca un movimiento. */
export function cuentasDe(m: Movimiento): string[] {
  switch (m.tipo) {
    case 'ingreso':
      return [m.destinoId];
    case 'gasto':
      return [m.origenId];
    case 'transferencia':
      return [m.origenId, m.destinoId];
  }
}

/** Categoría del mismo tipo que el movimiento y activa (ella y su grupo). */
function exigirCategoria(categoria: Categoria, tipo: 'ingreso' | 'gasto'): void {
  if (categoria.tipo !== tipo) {
    throw new ErrorDominio(
      'CATEGORIA_INCOHERENTE',
      `${categoria.nombre} es una categoría de ${categoria.tipo}, no de ${tipo}`,
    );
  }
  if (categoria.archivada) {
    throw new ErrorDominio('CATEGORIA_ARCHIVADA', `La categoría ${categoria.nombre} está archivada`);
  }
}

function exigirPositivo(monto: Dinero): void {
  if (!monto.esPositivo()) {
    throw new ErrorDominio('MONTO_INVALIDO', 'El monto debe ser mayor que cero');
  }
}

function exigirMoneda(monto: Dinero, cuenta: Cuenta): void {
  if (monto.moneda !== cuenta.moneda) {
    throw new ErrorDominio(
      'MONEDA_DISTINTA',
      `La cuenta ${cuenta.nombre} es en ${cuenta.moneda}, el monto viene en ${monto.moneda}`,
    );
  }
}

function exigirUsable(cuenta: Cuenta, fecha: FechaISO): void {
  if (cuenta.archivada) {
    throw new ErrorDominio('CUENTA_ARCHIVADA', `La cuenta ${cuenta.nombre} está archivada`);
  }
  if (fecha < cuenta.fechaApertura) {
    throw new ErrorDominio(
      'ANTES_DE_APERTURA',
      `La cuenta ${cuenta.nombre} se abrió el ${cuenta.fechaApertura}; el movimiento es anterior`,
    );
  }
}
