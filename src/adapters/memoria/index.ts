import type {
  ConsultaSaldos,
  CuentaRepositorio,
  Dependencias,
  GeneradorId,
  MovimientoRepositorio,
  Reloj,
} from '../../application/puertos';
import type { Cuenta } from '../../domain/cuenta';
import { ErrorDominio } from '../../domain/errores';
import type { FechaISO } from '../../domain/fecha';
import { cuentasDe, type Movimiento } from '../../domain/movimiento';
import { calcularSaldo } from '../../domain/saldo';

/**
 * Adaptador en memoria. Sirve para los tests y para desarrollar la UI sin
 * internet. Imita las restricciones de la base de datos (nombres únicos,
 * cuentas existentes) para que los tests sean fieles a producción.
 */
export class AlmacenMemoria {
  private readonly cuentas = new Map<string, Cuenta>();
  private readonly movimientos = new Map<string, Movimiento>();

  readonly cuentasRepo: CuentaRepositorio = {
    listar: async () => [...this.cuentas.values()],

    obtener: async (id) => this.cuentas.get(id) ?? null,

    guardar: async (cuenta) => {
      const duplicada = [...this.cuentas.values()].some(
        (c) => c.id !== cuenta.id && c.nombre === cuenta.nombre,
      );
      if (duplicada) {
        throw new ErrorDominio('NOMBRE_DUPLICADO', `Ya existe una cuenta llamada ${cuenta.nombre}`);
      }
      this.cuentas.set(cuenta.id, cuenta);
    },
  };

  readonly movimientosRepo: MovimientoRepositorio = {
    registrar: async (movimiento) => {
      if (cuentasDe(movimiento).some((id) => !this.cuentas.has(id))) {
        throw new ErrorDominio('CUENTA_NO_ENCONTRADA', 'La cuenta no existe');
      }
      this.movimientos.set(movimiento.id, movimiento);
    },

    eliminar: async (id) => {
      this.movimientos.delete(id);
    },

    listar: async (filtro = {}) =>
      [...this.movimientos.values()]
        .filter((m) => !filtro.desde || m.fecha >= filtro.desde)
        .filter((m) => !filtro.hasta || m.fecha <= filtro.hasta)
        .filter((m) => !filtro.cuentaId || cuentasDe(m).includes(filtro.cuentaId))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
  };

  readonly consultaSaldos: ConsultaSaldos = {
    saldos: async () => {
      const todos = [...this.movimientos.values()];
      return [...this.cuentas.values()].map((cuenta) => ({
        cuenta,
        saldo: calcularSaldo(cuenta, todos),
      }));
    },
  };
}

export class RelojFijo implements Reloj {
  constructor(private fecha: FechaISO) {}

  hoy(): FechaISO {
    return this.fecha;
  }

  mover(fecha: FechaISO): void {
    this.fecha = fecha;
  }
}

export class IdsSecuenciales implements GeneradorId {
  private n = 0;

  nuevo(): string {
    this.n += 1;
    return `id-${this.n}`;
  }
}

export function dependenciasEnMemoria(hoy: FechaISO): Dependencias & { reloj: RelojFijo } {
  const almacen = new AlmacenMemoria();
  return {
    cuentas: almacen.cuentasRepo,
    movimientos: almacen.movimientosRepo,
    consultaSaldos: almacen.consultaSaldos,
    reloj: new RelojFijo(hoy),
    ids: new IdsSecuenciales(),
  };
}
