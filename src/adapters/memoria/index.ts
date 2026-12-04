import type {
  CatalogoRepositorio,
  ConsultaSaldos,
  CuentaRepositorio,
  Dependencias,
  GeneradorId,
  MovimientoRepositorio,
  Reloj,
} from '../../application/puertos';
import type { Categoria, Grupo } from '../../domain/categoria';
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
  private readonly grupos = new Map<string, Grupo>();
  private readonly categorias = new Map<string, Categoria>();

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
      if (movimiento.tipo !== 'transferencia' && !this.categorias.has(movimiento.categoriaId)) {
        throw new ErrorDominio('CATEGORIA_NO_ENCONTRADA', 'La categoría no existe');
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

  readonly catalogoRepo: CatalogoRepositorio = {
    listarGrupos: async () => [...this.grupos.values()],
    listarCategorias: async () => [...this.categorias.values()],

    guardarGrupo: async (grupo) => {
      const duplicado = [...this.grupos.values()].some(
        (g) => g.id !== grupo.id && g.tipo === grupo.tipo && g.nombre === grupo.nombre,
      );
      if (duplicado) throw new ErrorDominio('NOMBRE_DUPLICADO', `Ya existe un grupo llamado ${grupo.nombre}`);
      this.grupos.set(grupo.id, grupo);
    },

    guardarCategoria: async (categoria) => {
      if (!this.grupos.has(categoria.grupoId)) {
        throw new ErrorDominio('CATEGORIA_NO_ENCONTRADA', 'El grupo no existe');
      }
      const duplicada = [...this.categorias.values()].some(
        (c) => c.id !== categoria.id && c.grupoId === categoria.grupoId && c.nombre === categoria.nombre,
      );
      if (duplicada) throw new ErrorDominio('NOMBRE_DUPLICADO', `Ya existe la categoría ${categoria.nombre} en ese grupo`);
      this.categorias.set(categoria.id, categoria);
    },

    crearCatalogoInicial: async (grupos, categorias) => {
      if (this.grupos.size > 0) return false;
      const ids = new Set(grupos.map((g) => g.id));
      if (categorias.some((c) => !ids.has(c.grupoId))) {
        throw new ErrorDominio('CATEGORIA_NO_ENCONTRADA', 'Categoría con grupo inexistente');
      }
      grupos.forEach((g) => this.grupos.set(g.id, g));
      categorias.forEach((c) => this.categorias.set(c.id, c));
      return true;
    },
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
    catalogo: almacen.catalogoRepo,
    consultaSaldos: almacen.consultaSaldos,
    reloj: new RelojFijo(hoy),
    ids: new IdsSecuenciales(),
  };
}
