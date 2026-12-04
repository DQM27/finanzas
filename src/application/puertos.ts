import type { Cuenta } from '../domain/cuenta';
import type { FechaISO } from '../domain/fecha';
import type { Movimiento } from '../domain/movimiento';
import type { SaldoCuenta } from '../domain/saldo';

/**
 * Puertos: lo que la aplicación necesita del mundo exterior, sin saber cómo
 * se hace. Supabase, la memoria de los tests o un futuro backend en Rust
 * son adaptadores que cumplen estos contratos.
 */

export interface CuentaRepositorio {
  listar(): Promise<Cuenta[]>;
  obtener(id: string): Promise<Cuenta | null>;
  /** Crea o actualiza. Lanza ErrorDominio('NOMBRE_DUPLICADO') si el nombre ya existe. */
  guardar(cuenta: Cuenta): Promise<void>;
}

export interface FiltroMovimientos {
  readonly desde?: FechaISO;
  readonly hasta?: FechaISO;
  readonly cuentaId?: string;
}

export interface MovimientoRepositorio {
  registrar(movimiento: Movimiento): Promise<void>;
  /** Ordenados del más reciente al más antiguo. */
  listar(filtro?: FiltroMovimientos): Promise<Movimiento[]>;
  eliminar(id: string): Promise<void>;
}

/**
 * Lectura optimizada de saldos. En Supabase la resuelve una vista SQL;
 * en memoria, el cálculo del dominio. Separarla de los repositorios permite
 * que las lecturas sean rápidas sin que las escrituras salten el dominio.
 */
export interface ConsultaSaldos {
  saldos(): Promise<SaldoCuenta[]>;
}

export interface Reloj {
  hoy(): FechaISO;
}

export interface GeneradorId {
  nuevo(): string;
}

export interface Dependencias {
  readonly cuentas: CuentaRepositorio;
  readonly movimientos: MovimientoRepositorio;
  readonly consultaSaldos: ConsultaSaldos;
  readonly reloj: Reloj;
  readonly ids: GeneradorId;
}
