import { ErrorDominio } from './errores';

/**
 * Clasificación en dos niveles: grupo (Hogar) → categoría (Luz).
 * El tipo vive en el grupo y la categoría lo hereda: una categoría de gasto
 * nunca puede usarse en un ingreso ni al revés.
 *
 * Solo ingresos y gastos se categorizan. Una transferencia mueve dinero entre
 * cuentas propias (pagar una cuota, cambiar ₡ a $): no es consumo.
 */
export type TipoCategoria = 'gasto' | 'ingreso';

/** Base de la regla 50/30/20 y de la pregunta "¿qué puedo recortar?". */
export type Naturaleza = 'necesidad' | 'gusto';

export interface Grupo {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: TipoCategoria;
  readonly orden: number;
  readonly archivado: boolean;
}

export interface Categoria {
  readonly id: string;
  readonly grupoId: string;
  /** Heredado del grupo. */
  readonly tipo: TipoCategoria;
  readonly nombre: string;
  /** Obligatoria en gastos, null en ingresos. */
  readonly naturaleza: Naturaleza | null;
  readonly orden: number;
  readonly archivada: boolean;
}

const LARGO_MAXIMO = 40;

function nombreValido(valor: string, campo: string): string {
  const limpio = valor.trim();
  if (limpio.length === 0 || limpio.length > LARGO_MAXIMO) {
    throw new ErrorDominio('NOMBRE_INVALIDO', `${campo} debe tener entre 1 y ${LARGO_MAXIMO} caracteres`);
  }
  return limpio;
}

export function crearGrupo(datos: { id: string; nombre: string; tipo: TipoCategoria; orden?: number }): Grupo {
  return {
    id: datos.id,
    nombre: nombreValido(datos.nombre, 'El nombre del grupo'),
    tipo: datos.tipo,
    orden: datos.orden ?? 0,
    archivado: false,
  };
}

export function crearCategoria(datos: {
  id: string;
  grupo: Grupo;
  nombre: string;
  naturaleza?: Naturaleza | null;
  orden?: number;
}): Categoria {
  const naturaleza = datos.naturaleza ?? null;
  if (datos.grupo.tipo === 'gasto' && !naturaleza) {
    throw new ErrorDominio('NATURALEZA_REQUERIDA', 'Indica si este gasto es una necesidad o un gusto');
  }
  if (datos.grupo.tipo === 'ingreso' && naturaleza) {
    throw new ErrorDominio('NATURALEZA_REQUERIDA', 'Una categoría de ingreso no es necesidad ni gusto');
  }
  if (datos.grupo.archivado) {
    throw new ErrorDominio('CATEGORIA_ARCHIVADA', `El grupo ${datos.grupo.nombre} está archivado`);
  }
  return {
    id: datos.id,
    grupoId: datos.grupo.id,
    tipo: datos.grupo.tipo,
    nombre: nombreValido(datos.nombre, 'El nombre de la categoría'),
    naturaleza,
    orden: datos.orden ?? 0,
    archivada: false,
  };
}

export const archivarCategoria = (c: Categoria): Categoria => ({ ...c, archivada: true });
export const archivarGrupo = (g: Grupo): Grupo => ({ ...g, archivado: true });

/** Una categoría se puede usar si ella y su grupo están activos. */
export function categoriaUsable(c: Categoria, grupo: Grupo | undefined): boolean {
  return !c.archivada && !!grupo && !grupo.archivado;
}
