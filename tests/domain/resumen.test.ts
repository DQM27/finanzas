import { describe, expect, it } from 'vitest';
import { crearCategoria, crearGrupo } from '../../src/domain/categoria';
import { Dinero } from '../../src/domain/dinero';
import { fechaISO } from '../../src/domain/fecha';
import type { Movimiento } from '../../src/domain/movimiento';
import { mesDe, resumirPeriodo } from '../../src/domain/resumen';

const hogar = crearGrupo({ id: 'hogar', nombre: 'Hogar', tipo: 'gasto' });
const personal = crearGrupo({ id: 'personal', nombre: 'Personal', tipo: 'gasto' });
const ingresos = crearGrupo({ id: 'ing', nombre: 'Ingresos', tipo: 'ingreso' });
const categorias = [
  crearCategoria({ id: 'luz', grupo: hogar, nombre: 'Luz', naturaleza: 'necesidad' }),
  crearCategoria({ id: 'casa', grupo: hogar, nombre: 'Casa', naturaleza: 'necesidad' }),
  crearCategoria({ id: 'gustos', grupo: personal, nombre: 'Gustos', naturaleza: 'gusto' }),
  crearCategoria({ id: 'salario', grupo: ingresos, nombre: 'Salario' }),
];
const grupos = [hogar, personal, ingresos];
const crc = (n: number) => Dinero.deUnidades(n, 'CRC');
const f = fechaISO;

const movimientos: Movimiento[] = [
  { id: '1', fecha: f('2026-12-01'), descripcion: '', tipo: 'ingreso', destinoId: 'bac', monto: crc(400000), categoriaId: 'salario' },
  { id: '2', fecha: f('2026-12-02'), descripcion: '', tipo: 'gasto', origenId: 'bac', monto: crc(300000), categoriaId: 'casa' },
  { id: '3', fecha: f('2026-12-05'), descripcion: '', tipo: 'gasto', origenId: 'bac', monto: crc(20000), categoriaId: 'luz' },
  { id: '4', fecha: f('2026-12-06'), descripcion: '', tipo: 'gasto', origenId: 'bac', monto: crc(80000), categoriaId: 'gustos' },
  // Transferencia: no cuenta como gasto
  { id: '5', fecha: f('2026-12-07'), descripcion: '', tipo: 'transferencia', origenId: 'bac', destinoId: 'deuda',
    monto: crc(100000), montoDestino: crc(100000) },
  // Fuera del mes
  { id: '6', fecha: f('2026-11-30'), descripcion: '', tipo: 'gasto', origenId: 'bac', monto: crc(999999), categoriaId: 'luz' },
];

describe('resumirPeriodo', () => {
  const { desde, hasta } = mesDe(f('2026-12-15'));
  const [r] = resumirPeriodo(movimientos, categorias, grupos, desde, hasta);

  it('suma ingresos y gastos del mes, sin transferencias ni otros meses', () => {
    expect(r?.ingresos.unidades).toBe(400000);
    expect(r?.gastos.unidades).toBe(400000);
  });

  it('agrupa por grupo con porcentaje, de mayor a menor', () => {
    expect(r?.porGrupo.map((g) => [g.grupo.nombre, g.monto.unidades, g.porcentaje])).toEqual([
      ['Hogar', 320000, 80],
      ['Personal', 80000, 20],
    ]);
  });

  it('separa necesidad de gusto', () => {
    expect(r?.porNaturaleza.necesidad.unidades).toBe(320000);
    expect(r?.porNaturaleza.gusto.unidades).toBe(80000);
  });
});

describe('mesDe', () => {
  it('calcula el último día real del mes', () => {
    expect(mesDe(f('2027-02-10'))).toEqual({ desde: '2027-02-01', hasta: '2027-02-28' });
    expect(mesDe(f('2028-02-10')).hasta).toBe('2028-02-29');
    expect(mesDe(f('2026-12-31')).hasta).toBe('2026-12-31');
  });
});
