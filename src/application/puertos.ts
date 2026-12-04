import type { Categoria, Grupo } from '../domain/categoria';
import type { Cuenta } from '../domain/cuenta';
import type { FechaISO } from '../domain/fecha';
import type { IngresoFijo, IngresoPuntual } from '../domain/ingreso-esperado';
import type { PeriodoPago } from '../domain/periodo';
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

/** Grupos y categorías. */
export interface CatalogoRepositorio {
  listarGrupos(): Promise<Grupo[]>;
  /** Cada categoría trae el tipo de su grupo. */
  listarCategorias(): Promise<Categoria[]>;
  /** Crea o actualiza. Lanza ErrorDominio('NOMBRE_DUPLICADO') si el nombre ya existe. */
  guardarGrupo(grupo: Grupo): Promise<void>;
  guardarCategoria(categoria: Categoria): Promise<void>;
  /**
   * Crea grupos y categorías iniciales en UNA operación atómica (todo o
   * nada), solo si la persona todavía no tiene grupos. Devuelve true si los
   * creó. Seguro ante llamadas simultáneas.
   */
  crearCatalogoInicial(grupos: readonly Grupo[], categorias: readonly Categoria[]): Promise<boolean>;
}

/** Calendario de cortes y pagos. */
export interface CalendarioRepositorio {
  listar(): Promise<PeriodoPago[]>;
  /** Crea o actualiza. */
  guardar(periodo: PeriodoPago): Promise<void>;
}

/** Plan de ingresos: fijos y puntuales. */
export interface PlanIngresosRepositorio {
  listarFijos(): Promise<IngresoFijo[]>;
  guardarFijo(fijo: IngresoFijo): Promise<void>;
  listarPuntuales(): Promise<IngresoPuntual[]>;
  guardarPuntual(puntual: IngresoPuntual): Promise<void>;
  /** Un puntual es un plan, no historia: se puede borrar. */
  eliminarPuntual(id: string): Promise<void>;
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
  readonly catalogo: CatalogoRepositorio;
  readonly calendario: CalendarioRepositorio;
  readonly planIngresos: PlanIngresosRepositorio;
  readonly consultaSaldos: ConsultaSaldos;
  readonly reloj: Reloj;
  readonly ids: GeneradorId;
}
