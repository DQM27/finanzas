import { archivarCuenta as archivar, crearCuenta, type Cuenta, type TipoCuenta } from '../domain/cuenta';
import { Dinero, type Moneda } from '../domain/dinero';
import { ErrorDominio } from '../domain/errores';
import { fechaISO } from '../domain/fecha';
import { crearMovimiento, type Movimiento } from '../domain/movimiento';
import { resumirPatrimonio, type ResumenMoneda, type SaldoCuenta } from '../domain/saldo';
import type { Dependencias, FiltroMovimientos } from './puertos';

/**
 * Casos de uso: lo que la persona puede hacer con el sistema.
 *
 * Reciben datos primitivos (lo que llega de un formulario: números en
 * unidades, fechas como texto) y los convierten al dominio. Así la UI nunca
 * construye objetos del dominio a mano ni conoce los céntimos.
 */

export interface EntradaAbrirCuenta {
  readonly nombre: string;
  readonly tipo: TipoCuenta;
  readonly moneda: Moneda;
  readonly acreedor?: string;
  /** En unidades (colones o dólares). Activo: lo que hay. Deuda: lo que se debe. */
  readonly saldoApertura: number;
  /** AAAA-MM-DD. Por defecto, hoy. */
  readonly fechaApertura?: string;
}

export type EntradaMovimiento =
  | { readonly tipo: 'ingreso'; readonly destinoId: string; readonly monto: number;
      readonly fecha?: string; readonly descripcion?: string }
  | { readonly tipo: 'gasto'; readonly origenId: string; readonly monto: number;
      readonly fecha?: string; readonly descripcion?: string }
  | { readonly tipo: 'transferencia'; readonly origenId: string; readonly destinoId: string;
      readonly monto: number; readonly montoDestino?: number;
      readonly fecha?: string; readonly descripcion?: string };

export interface EstadoFinanciero {
  readonly saldos: SaldoCuenta[];
  readonly resumen: ResumenMoneda[];
}

export function crearCasosDeUso(deps: Dependencias) {
  async function cuentaExistente(id: string): Promise<Cuenta> {
    const cuenta = await deps.cuentas.obtener(id);
    if (!cuenta) throw new ErrorDominio('CUENTA_NO_ENCONTRADA', 'La cuenta no existe');
    return cuenta;
  }

  return {
    async abrirCuenta(entrada: EntradaAbrirCuenta): Promise<Cuenta> {
      const cuenta = crearCuenta({
        id: deps.ids.nuevo(),
        nombre: entrada.nombre,
        tipo: entrada.tipo,
        moneda: entrada.moneda,
        acreedor: entrada.acreedor ?? null,
        saldoApertura: Dinero.deUnidades(entrada.saldoApertura, entrada.moneda),
        fechaApertura: entrada.fechaApertura ? fechaISO(entrada.fechaApertura) : deps.reloj.hoy(),
      });
      await deps.cuentas.guardar(cuenta);
      return cuenta;
    },

    async archivarCuenta(id: string): Promise<void> {
      const cuenta = await cuentaExistente(id);
      if (!cuenta.archivada) await deps.cuentas.guardar(archivar(cuenta));
    },

    async listarCuentas(): Promise<Cuenta[]> {
      return deps.cuentas.listar();
    },

    async registrarMovimiento(entrada: EntradaMovimiento): Promise<Movimiento> {
      const comun = {
        id: deps.ids.nuevo(),
        fecha: entrada.fecha ? fechaISO(entrada.fecha) : deps.reloj.hoy(),
        ...(entrada.descripcion !== undefined && { descripcion: entrada.descripcion }),
      };

      let movimiento: Movimiento;
      switch (entrada.tipo) {
        case 'ingreso': {
          const destino = await cuentaExistente(entrada.destinoId);
          movimiento = crearMovimiento({
            ...comun, tipo: 'ingreso', destino,
            monto: Dinero.deUnidades(entrada.monto, destino.moneda),
          });
          break;
        }
        case 'gasto': {
          const origen = await cuentaExistente(entrada.origenId);
          movimiento = crearMovimiento({
            ...comun, tipo: 'gasto', origen,
            monto: Dinero.deUnidades(entrada.monto, origen.moneda),
          });
          break;
        }
        case 'transferencia': {
          const [origen, destino] = await Promise.all([
            cuentaExistente(entrada.origenId),
            cuentaExistente(entrada.destinoId),
          ]);
          movimiento = crearMovimiento({
            ...comun, tipo: 'transferencia', origen, destino,
            monto: Dinero.deUnidades(entrada.monto, origen.moneda),
            ...(entrada.montoDestino !== undefined && {
              montoDestino: Dinero.deUnidades(entrada.montoDestino, destino.moneda),
            }),
          });
          break;
        }
      }

      await deps.movimientos.registrar(movimiento);
      return movimiento;
    },

    async eliminarMovimiento(id: string): Promise<void> {
      await deps.movimientos.eliminar(id);
    },

    async listarMovimientos(filtro?: FiltroMovimientos): Promise<Movimiento[]> {
      return deps.movimientos.listar(filtro);
    },

    async estadoFinanciero(): Promise<EstadoFinanciero> {
      const saldos = await deps.consultaSaldos.saldos();
      return { saldos, resumen: resumirPatrimonio(saldos) };
    },
  };
}

export type CasosDeUso = ReturnType<typeof crearCasosDeUso>;
