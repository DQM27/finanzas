import { CATALOGO_INICIAL } from '../domain/catalogo-inicial';
import {
  archivarCategoria as archivarCat,
  type Categoria,
  categoriaUsable,
  crearCategoria,
  crearGrupo,
  type Grupo,
  type Naturaleza,
  type TipoCategoria,
} from '../domain/categoria';
import { archivarCuenta as archivar, crearCuenta, type Cuenta, type TipoCuenta } from '../domain/cuenta';
import { Dinero, type Moneda } from '../domain/dinero';
import { ErrorDominio } from '../domain/errores';
import { fechaISO } from '../domain/fecha';
import { crearMovimiento, type Movimiento } from '../domain/movimiento';
import { mesDe, resumirPeriodo, type ResumenPeriodo } from '../domain/resumen';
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
  | { readonly tipo: 'ingreso'; readonly destinoId: string; readonly categoriaId: string; readonly monto: number;
      readonly fecha?: string; readonly descripcion?: string }
  | { readonly tipo: 'gasto'; readonly origenId: string; readonly categoriaId: string; readonly monto: number;
      readonly fecha?: string; readonly descripcion?: string }
  | { readonly tipo: 'transferencia'; readonly origenId: string; readonly destinoId: string;
      readonly monto: number; readonly montoDestino?: number;
      readonly fecha?: string; readonly descripcion?: string };

export interface EstadoFinanciero {
  readonly saldos: SaldoCuenta[];
  readonly resumen: ResumenMoneda[];
}

export interface Catalogo {
  readonly grupos: Grupo[];
  readonly categorias: Categoria[];
}

const porOrden = <T extends { orden: number; nombre: string }>(a: T, b: T) =>
  a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es');

export function crearCasosDeUso(deps: Dependencias) {
  async function cuentaExistente(id: string): Promise<Cuenta> {
    const cuenta = await deps.cuentas.obtener(id);
    if (!cuenta) throw new ErrorDominio('CUENTA_NO_ENCONTRADA', 'La cuenta no existe');
    return cuenta;
  }

  async function catalogo(): Promise<Catalogo> {
    const [grupos, categorias] = await Promise.all([deps.catalogo.listarGrupos(), deps.catalogo.listarCategorias()]);
    return { grupos: grupos.sort(porOrden), categorias: categorias.sort(porOrden) };
  }

  /**
   * La categoría tal como la ve el dominio al registrar: si su grupo está
   * archivado, ella también cuenta como archivada.
   */
  async function categoriaParaRegistrar(id: string): Promise<Categoria> {
    if (!id) throw new ErrorDominio('CATEGORIA_REQUERIDA', 'Elige una categoría');
    const { grupos, categorias } = await catalogo();
    const categoria = categorias.find((c) => c.id === id);
    if (!categoria) throw new ErrorDominio('CATEGORIA_NO_ENCONTRADA', 'La categoría no existe');
    const grupo = grupos.find((g) => g.id === categoria.grupoId);
    return { ...categoria, archivada: !categoriaUsable(categoria, grupo) };
  }

  return {
    // ---------------- Cuentas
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

    // ---------------- Categorías
    catalogo,

    /**
     * Si la persona todavía no tiene grupos, crea el catálogo inicial.
     * Todo se valida con el dominio y se guarda en una sola operación
     * atómica: nunca queda a medias. Devuelve true si lo creó.
     */
    async asegurarCatalogoInicial(): Promise<boolean> {
      if ((await deps.catalogo.listarGrupos()).length > 0) return false;
      const grupos: Grupo[] = [];
      const categorias: Categoria[] = [];
      for (const [i, g] of CATALOGO_INICIAL.entries()) {
        const grupo = crearGrupo({ id: deps.ids.nuevo(), nombre: g.nombre, tipo: g.tipo, orden: i });
        grupos.push(grupo);
        for (const [j, c] of g.categorias.entries()) {
          categorias.push(crearCategoria({ id: deps.ids.nuevo(), grupo, nombre: c.nombre, naturaleza: c.naturaleza, orden: j }));
        }
      }
      return deps.catalogo.crearCatalogoInicial(grupos, categorias);
    },

    async crearGrupo(entrada: { nombre: string; tipo: TipoCategoria }): Promise<Grupo> {
      const { grupos } = await catalogo();
      const orden = Math.max(-1, ...grupos.map((g) => g.orden)) + 1;
      const grupo = crearGrupo({ id: deps.ids.nuevo(), nombre: entrada.nombre, tipo: entrada.tipo, orden });
      await deps.catalogo.guardarGrupo(grupo);
      return grupo;
    },

    async crearCategoria(entrada: { grupoId: string; nombre: string; naturaleza?: Naturaleza | null }): Promise<Categoria> {
      const { grupos, categorias } = await catalogo();
      const grupo = grupos.find((g) => g.id === entrada.grupoId);
      if (!grupo) throw new ErrorDominio('CATEGORIA_NO_ENCONTRADA', 'El grupo no existe');
      const orden = Math.max(-1, ...categorias.filter((c) => c.grupoId === grupo.id).map((c) => c.orden)) + 1;
      const categoria = crearCategoria({
        id: deps.ids.nuevo(), grupo, nombre: entrada.nombre, naturaleza: entrada.naturaleza ?? null, orden,
      });
      await deps.catalogo.guardarCategoria(categoria);
      return categoria;
    },

    async archivarCategoria(id: string): Promise<void> {
      const { categorias } = await catalogo();
      const categoria = categorias.find((c) => c.id === id);
      if (!categoria) throw new ErrorDominio('CATEGORIA_NO_ENCONTRADA', 'La categoría no existe');
      if (!categoria.archivada) await deps.catalogo.guardarCategoria(archivarCat(categoria));
    },

    // ---------------- Movimientos
    async registrarMovimiento(entrada: EntradaMovimiento): Promise<Movimiento> {
      const comun = {
        id: deps.ids.nuevo(),
        fecha: entrada.fecha ? fechaISO(entrada.fecha) : deps.reloj.hoy(),
        ...(entrada.descripcion !== undefined && { descripcion: entrada.descripcion }),
      };

      let movimiento: Movimiento;
      switch (entrada.tipo) {
        case 'ingreso': {
          const [destino, categoria] = await Promise.all([
            cuentaExistente(entrada.destinoId),
            categoriaParaRegistrar(entrada.categoriaId),
          ]);
          movimiento = crearMovimiento({
            ...comun, tipo: 'ingreso', destino, categoria,
            monto: Dinero.deUnidades(entrada.monto, destino.moneda),
          });
          break;
        }
        case 'gasto': {
          const [origen, categoria] = await Promise.all([
            cuentaExistente(entrada.origenId),
            categoriaParaRegistrar(entrada.categoriaId),
          ]);
          movimiento = crearMovimiento({
            ...comun, tipo: 'gasto', origen, categoria,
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

    // ---------------- Lecturas
    async estadoFinanciero(): Promise<EstadoFinanciero> {
      const saldos = await deps.consultaSaldos.saldos();
      return { saldos, resumen: resumirPatrimonio(saldos) };
    },

    /** Ingresos, gastos por grupo y necesidad/gusto del mes de la fecha indicada (por defecto, hoy). */
    async resumenDelMes(fecha?: string): Promise<ResumenPeriodo[]> {
      const { desde, hasta } = mesDe(fecha ? fechaISO(fecha) : deps.reloj.hoy());
      const [movimientos, { grupos, categorias }] = await Promise.all([
        deps.movimientos.listar({ desde, hasta }),
        catalogo(),
      ]);
      return resumirPeriodo(movimientos, categorias, grupos, desde, hasta);
    },
  };
}

export type CasosDeUso = ReturnType<typeof crearCasosDeUso>;
