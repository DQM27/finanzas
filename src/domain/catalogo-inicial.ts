import type { Naturaleza, TipoCategoria } from './categoria';

/**
 * Catálogo con el que arranca una persona nueva. Salió de la hoja de
 * finanzas de Daniel y se puede editar, ampliar o archivar desde la app.
 */
export interface GrupoInicial {
  readonly nombre: string;
  readonly tipo: TipoCategoria;
  readonly categorias: readonly { readonly nombre: string; readonly naturaleza: Naturaleza | null }[];
}

const necesidad = (nombre: string) => ({ nombre, naturaleza: 'necesidad' as const });
const gusto = (nombre: string) => ({ nombre, naturaleza: 'gusto' as const });
const ingreso = (nombre: string) => ({ nombre, naturaleza: null });

export const CATALOGO_INICIAL: readonly GrupoInicial[] = [
  { nombre: 'Hogar', tipo: 'gasto', categorias: [necesidad('Casa'), necesidad('Luz'), necesidad('Agua'), necesidad('Internet')] },
  { nombre: 'Alimentación', tipo: 'gasto', categorias: [necesidad('Comida')] },
  { nombre: 'Transporte', tipo: 'gasto', categorias: [necesidad('Gasolina'), necesidad('Mantenimiento moto')] },
  { nombre: 'Familia', tipo: 'gasto', categorias: [necesidad('Hijastra'), necesidad('Otros familia')] },
  { nombre: 'Servicios', tipo: 'gasto', categorias: [necesidad('Línea'), gusto('Suscripciones')] },
  { nombre: 'Personal', tipo: 'gasto', categorias: [necesidad('Trámites'), gusto('Gustos')] },
  { nombre: 'Ingresos', tipo: 'ingreso',
    categorias: [ingreso('Salario'), ingreso('Extras'), ingreso('Aguinaldo'), ingreso('Aportes familiares')] },
];
