import type { Categoria, Grupo } from '../../domain/categoria';
import type { Cuenta } from '../../domain/cuenta';
import { Dinero, type Moneda } from '../../domain/dinero';
import { ErrorInfraestructura } from '../../domain/errores';
import { fechaISO } from '../../domain/fecha';
import type { IngresoFijo, IngresoPuntual } from '../../domain/ingreso-esperado';
import type { Movimiento } from '../../domain/movimiento';
import { crearPeriodo, type PeriodoPago } from '../../domain/periodo';
import type {
  Database, FilaCategoria, FilaCuenta, FilaGrupo, FilaIngresoFijo, FilaIngresoPuntual, FilaMovimiento, FilaPeriodo,
  FilaSaldo,
} from './tipos-db';

/**
 * Traducción entre filas de la base y entidades del dominio.
 * Las filas vienen de una fuente que ya validó todo; si algo no cuadra
 * es un fallo de infraestructura (esquema desalineado), no del usuario.
 */

export function filaACuenta(f: FilaCuenta): Cuenta {
  return {
    id: f.id,
    nombre: f.nombre,
    tipo: f.tipo,
    moneda: f.moneda,
    acreedor: f.acreedor,
    saldoApertura: Dinero.deCentimos(f.saldo_apertura, f.moneda),
    fechaApertura: fechaISO(f.fecha_apertura),
    archivada: f.archivada,
  };
}

export function cuentaAFila(c: Cuenta): Database['public']['Tables']['cuentas']['Insert'] {
  return {
    id: c.id,
    nombre: c.nombre,
    tipo: c.tipo,
    moneda: c.moneda,
    acreedor: c.acreedor,
    saldo_apertura: c.saldoApertura.centimos,
    fecha_apertura: c.fechaApertura,
    archivada: c.archivada,
  };
}

/** La vista trae todos los campos de la cuenta más su saldo calculado. */
export function filaASaldo(f: FilaSaldo): { cuenta: Cuenta; saldo: Dinero } {
  if (
    f.id === null || f.nombre === null || f.tipo === null || f.moneda === null ||
    f.saldo_apertura === null || f.fecha_apertura === null || f.saldo === null
  ) {
    throw new ErrorInfraestructura('La vista de saldos devolvió una fila incompleta');
  }
  const cuenta: Cuenta = {
    id: f.id,
    nombre: f.nombre,
    tipo: f.tipo,
    moneda: f.moneda,
    acreedor: f.acreedor,
    saldoApertura: Dinero.deCentimos(f.saldo_apertura, f.moneda),
    fechaApertura: fechaISO(f.fecha_apertura),
    archivada: f.archivada ?? false,
  };
  return { cuenta, saldo: Dinero.deCentimos(f.saldo, f.moneda) };
}

export function movimientoAFila(m: Movimiento): Database['public']['Tables']['movimientos']['Insert'] {
  const base = { id: m.id, fecha: m.fecha, tipo: m.tipo, monto: m.monto.centimos, descripcion: m.descripcion };
  switch (m.tipo) {
    case 'ingreso':
      return { ...base, cuenta_destino_id: m.destinoId, categoria_id: m.categoriaId };
    case 'gasto':
      return { ...base, cuenta_origen_id: m.origenId, categoria_id: m.categoriaId };
    case 'transferencia':
      return {
        ...base,
        cuenta_origen_id: m.origenId,
        cuenta_destino_id: m.destinoId,
        // La base solo guarda el monto destino cuando hay cambio de moneda
        monto_destino: m.montoDestino.moneda === m.monto.moneda ? null : m.montoDestino.centimos,
      };
  }
}

/**
 * Las filas de movimientos no guardan moneda: se deduce de las cuentas.
 * `monedaDe` resuelve la moneda de una cuenta por id.
 */
export function filaAMovimiento(f: FilaMovimiento, monedaDe: (cuentaId: string) => Moneda): Movimiento {
  const base = { id: f.id, fecha: fechaISO(f.fecha), descripcion: f.descripcion };
  const requerido = (id: string | null, campo: string): string => {
    if (!id) throw new ErrorInfraestructura(`Movimiento ${f.id} sin ${campo}`);
    return id;
  };

  switch (f.tipo) {
    case 'ingreso': {
      const destinoId = requerido(f.cuenta_destino_id, 'cuenta destino');
      return { ...base, tipo: 'ingreso', destinoId, monto: Dinero.deCentimos(f.monto, monedaDe(destinoId)),
        categoriaId: requerido(f.categoria_id, 'categoría') };
    }
    case 'gasto': {
      const origenId = requerido(f.cuenta_origen_id, 'cuenta origen');
      return { ...base, tipo: 'gasto', origenId, monto: Dinero.deCentimos(f.monto, monedaDe(origenId)),
        categoriaId: requerido(f.categoria_id, 'categoría') };
    }
    case 'transferencia': {
      const origenId = requerido(f.cuenta_origen_id, 'cuenta origen');
      const destinoId = requerido(f.cuenta_destino_id, 'cuenta destino');
      const monto = Dinero.deCentimos(f.monto, monedaDe(origenId));
      const montoDestino = Dinero.deCentimos(f.monto_destino ?? f.monto, monedaDe(destinoId));
      return { ...base, tipo: 'transferencia', origenId, destinoId, monto, montoDestino };
    }
  }
}

// ---------------- Catálogo

export function filaAGrupo(f: FilaGrupo): Grupo {
  return { id: f.id, nombre: f.nombre, tipo: f.tipo, orden: f.orden, archivado: f.archivado };
}

export function grupoAFila(g: Grupo): Database['public']['Tables']['grupos_categoria']['Insert'] {
  return { id: g.id, nombre: g.nombre, tipo: g.tipo, orden: g.orden, archivado: g.archivado };
}

/** La fila no trae el tipo: se hereda del grupo. */
export function filaACategoria(f: FilaCategoria, tipoDeGrupo: (grupoId: string) => Grupo['tipo']): Categoria {
  return {
    id: f.id, grupoId: f.grupo_id, tipo: tipoDeGrupo(f.grupo_id), nombre: f.nombre,
    naturaleza: f.naturaleza, orden: f.orden, archivada: f.archivada,
  };
}

export function categoriaAFila(c: Categoria): Database['public']['Tables']['categorias']['Insert'] {
  return {
    id: c.id, grupo_id: c.grupoId, nombre: c.nombre, naturaleza: c.naturaleza, orden: c.orden, archivada: c.archivada,
  };
}

/** Formato que espera la función atómica `crear_catalogo_inicial`. */
export function catalogoAJson(grupos: readonly Grupo[], categorias: readonly Categoria[]) {
  return grupos.map((g) => ({
    id: g.id, nombre: g.nombre, tipo: g.tipo, orden: g.orden,
    categorias: categorias
      .filter((c) => c.grupoId === g.id)
      .map((c) => ({ id: c.id, nombre: c.nombre, naturaleza: c.naturaleza, orden: c.orden })),
  }));
}

// ---------------- Calendario e ingresos esperados

export function filaAPeriodo(f: FilaPeriodo): PeriodoPago {
  return crearPeriodo({
    id: f.id, anio: f.anio, mes: f.mes, quincena: f.quincena,
    inicioCorte: fechaISO(f.inicio_corte), finCorte: fechaISO(f.fin_corte),
    reportarAntes: fechaISO(f.reportar_antes), fechaPago: fechaISO(f.fecha_pago), oficial: f.oficial,
  });
}

export function periodoAFila(p: PeriodoPago): Database['public']['Tables']['periodos_pago']['Insert'] {
  return {
    id: p.id, anio: p.anio, mes: p.mes, quincena: p.quincena, inicio_corte: p.inicioCorte, fin_corte: p.finCorte,
    reportar_antes: p.reportarAntes, fecha_pago: p.fechaPago, oficial: p.oficial,
  };
}

const quincenaDe = (q: number | null): 1 | 2 | null => (q === 1 || q === 2 ? q : null);

export function filaAIngresoFijo(f: FilaIngresoFijo, monedaDe: (cuentaId: string) => Moneda): IngresoFijo {
  return {
    id: f.id, nombre: f.nombre, categoriaId: f.categoria_id, cuentaId: f.cuenta_id,
    monto: Dinero.deCentimos(f.monto, monedaDe(f.cuenta_id)), quincena: quincenaDe(f.quincena), activo: f.activo,
  };
}

export function ingresoFijoAFila(i: IngresoFijo): Database['public']['Tables']['ingresos_fijos']['Insert'] {
  return {
    id: i.id, nombre: i.nombre, categoria_id: i.categoriaId, cuenta_id: i.cuentaId, monto: i.monto.centimos,
    quincena: i.quincena, activo: i.activo,
  };
}

export function filaAIngresoPuntual(f: FilaIngresoPuntual, monedaDe: (cuentaId: string) => Moneda): IngresoPuntual {
  return {
    id: f.id, periodoId: f.periodo_id, nombre: f.nombre, categoriaId: f.categoria_id, cuentaId: f.cuenta_id,
    monto: Dinero.deCentimos(f.monto, monedaDe(f.cuenta_id)),
  };
}

export function ingresoPuntualAFila(i: IngresoPuntual): Database['public']['Tables']['ingresos_puntuales']['Insert'] {
  return {
    id: i.id, periodo_id: i.periodoId, nombre: i.nombre, categoria_id: i.categoriaId, cuenta_id: i.cuentaId,
    monto: i.monto.centimos,
  };
}
