import { describe, expect, it } from 'vitest';
import { CATALOGO_INICIAL } from '../../src/domain/catalogo-inicial';
import { archivarGrupo, categoriaUsable, crearCategoria, crearGrupo } from '../../src/domain/categoria';

const hogar = crearGrupo({ id: 'g1', nombre: ' Hogar ', tipo: 'gasto' });
const ingresos = crearGrupo({ id: 'g2', nombre: 'Ingresos', tipo: 'ingreso' });

describe('grupos y categorías', () => {
  it('la categoría hereda el tipo del grupo y limpia el nombre', () => {
    const c = crearCategoria({ id: 'c', grupo: hogar, nombre: ' Luz ', naturaleza: 'necesidad' });
    expect(hogar.nombre).toBe('Hogar');
    expect(c).toMatchObject({ tipo: 'gasto', nombre: 'Luz', grupoId: 'g1', archivada: false });
  });

  it('un gasto exige necesidad o gusto; un ingreso no lo admite', () => {
    expect(() => crearCategoria({ id: 'c', grupo: hogar, nombre: 'Agua' })).toThrowError(/necesidad o un gusto/);
    expect(() => crearCategoria({ id: 'c', grupo: ingresos, nombre: 'Extras', naturaleza: 'gusto' }))
      .toThrowError(/ni gusto/);
    expect(crearCategoria({ id: 'c', grupo: ingresos, nombre: 'Extras' }).naturaleza).toBeNull();
  });

  it('valida nombres de 1 a 40 caracteres', () => {
    expect(() => crearGrupo({ id: 'g', nombre: '', tipo: 'gasto' })).toThrowError(/40/);
    expect(() => crearCategoria({ id: 'c', grupo: hogar, nombre: 'x'.repeat(41), naturaleza: 'gusto' }))
      .toThrowError(/40/);
  });

  it('no se crean categorías en un grupo archivado, y sus categorías dejan de ser usables', () => {
    const c = crearCategoria({ id: 'c', grupo: hogar, nombre: 'Luz', naturaleza: 'necesidad' });
    const archivado = archivarGrupo(hogar);
    expect(() => crearCategoria({ id: 'x', grupo: archivado, nombre: 'Agua', naturaleza: 'necesidad' }))
      .toThrowError(/archivado/);
    expect(categoriaUsable(c, hogar)).toBe(true);
    expect(categoriaUsable(c, archivado)).toBe(false);
  });
});

describe('catálogo inicial', () => {
  it('es coherente: gastos con naturaleza, ingresos sin ella, nombres únicos por grupo', () => {
    for (const g of CATALOGO_INICIAL) {
      const grupo = crearGrupo({ id: g.nombre, nombre: g.nombre, tipo: g.tipo });
      const nombres = new Set<string>();
      for (const c of g.categorias) {
        expect(() => crearCategoria({ id: c.nombre, grupo, nombre: c.nombre, naturaleza: c.naturaleza })).not.toThrow();
        expect(nombres.has(c.nombre)).toBe(false);
        nombres.add(c.nombre);
      }
    }
  });
});
