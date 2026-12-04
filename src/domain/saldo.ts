import type { Cuenta } from './cuenta';
import { Dinero, type Moneda } from './dinero';
import type { Movimiento } from './movimiento';

/**
 * Cómo afecta un movimiento a una cuenta, desde el punto de vista de su saldo.
 *
 *   activo → saldo = disponible:  entra suma, sale resta
 *   deuda  → saldo = lo que debo: sale suma (el acreedor puso la plata),
 *                                 entra resta (abono)
 *
 * Esta función es la definición de verdad; la vista SQL `saldos_cuentas`
 * replica la misma regla y los tests verifican que coinciden.
 */
export function efectoEnSaldo(m: Movimiento, cuenta: Cuenta): Dinero {
  const signo = cuenta.tipo === 'activo' ? 1 : -1;
  let neto = 0;

  if ((m.tipo === 'ingreso' || m.tipo === 'transferencia') && m.destinoId === cuenta.id) {
    const entrada = m.tipo === 'transferencia' ? m.montoDestino : m.monto;
    neto += entrada.centimos;
  }
  if ((m.tipo === 'gasto' || m.tipo === 'transferencia') && m.origenId === cuenta.id) {
    neto -= m.monto.centimos;
  }

  return Dinero.deCentimos(neto * signo, cuenta.moneda);
}

export function calcularSaldo(cuenta: Cuenta, movimientos: readonly Movimiento[]): Dinero {
  return movimientos.reduce(
    (saldo, m) => saldo.sumar(efectoEnSaldo(m, cuenta)),
    cuenta.saldoApertura,
  );
}

export interface SaldoCuenta {
  readonly cuenta: Cuenta;
  readonly saldo: Dinero;
}

export interface ResumenMoneda {
  readonly moneda: Moneda;
  readonly activos: Dinero;
  readonly deudas: Dinero;
  /** Lo que tengo menos lo que debo. */
  readonly patrimonio: Dinero;
}

/**
 * Patrimonio por moneda. No se convierten ₡ y $ entre sí: eso requiere
 * un tipo de cambio y es una decisión de presentación, no del dominio.
 * Las cuentas archivadas se incluyen: archivar no hace desaparecer una deuda.
 */
export function resumirPatrimonio(saldos: readonly SaldoCuenta[]): ResumenMoneda[] {
  const porMoneda = new Map<Moneda, { activos: Dinero; deudas: Dinero }>();

  for (const { cuenta, saldo } of saldos) {
    const acumulado = porMoneda.get(cuenta.moneda) ?? {
      activos: Dinero.cero(cuenta.moneda),
      deudas: Dinero.cero(cuenta.moneda),
    };
    if (cuenta.tipo === 'activo') acumulado.activos = acumulado.activos.sumar(saldo);
    else acumulado.deudas = acumulado.deudas.sumar(saldo);
    porMoneda.set(cuenta.moneda, acumulado);
  }

  return [...porMoneda].map(([moneda, { activos, deudas }]) => ({
    moneda,
    activos,
    deudas,
    patrimonio: activos.restar(deudas),
  }));
}
