import { describe, expect, it } from 'vitest';
import { archivarCuenta, crearCuenta } from '../../src/domain/cuenta';
import { Dinero } from '../../src/domain/dinero';
import { fechaISO } from '../../src/domain/fecha';

const base = {
  id: 'c1',
  moneda: 'CRC' as const,
  saldoApertura: Dinero.deUnidades(1000, 'CRC'),
  fechaApertura: fechaISO('2026-12-01'),
};

describe('crearCuenta', () => {
  it('crea un activo sin acreedor y limpia espacios', () => {
    const c = crearCuenta({ ...base, nombre: '  BAC  ', tipo: 'activo' });
    expect(c.nombre).toBe('BAC');
    expect(c.acreedor).toBeNull();
    expect(c.archivada).toBe(false);
  });

  it('exige acreedor en una deuda', () => {
    expect(() => crearCuenta({ ...base, nombre: 'Tasa Cero', tipo: 'deuda' }))
      .toThrowError(/acreedor/);
    expect(() => crearCuenta({ ...base, nombre: 'Tasa Cero', tipo: 'deuda', acreedor: '   ' }))
      .toThrowError(/acreedor/);
  });

  it('prohíbe acreedor en un activo', () => {
    expect(() => crearCuenta({ ...base, nombre: 'BAC', tipo: 'activo', acreedor: 'Alguien' }))
      .toThrowError(/no tiene acreedor/);
  });

  it('valida el nombre', () => {
    expect(() => crearCuenta({ ...base, nombre: '', tipo: 'activo' })).toThrowError(/nombre/i);
    expect(() => crearCuenta({ ...base, nombre: 'x'.repeat(61), tipo: 'activo' })).toThrowError(/60/);
  });

  it('exige el saldo de apertura en la moneda de la cuenta y no negativo', () => {
    expect(() => crearCuenta({ ...base, nombre: 'Moto', tipo: 'deuda', acreedor: 'Agencia', moneda: 'USD' }))
      .toThrowError(/moneda/);
    expect(() => crearCuenta({ ...base, nombre: 'BAC', tipo: 'activo',
      saldoApertura: Dinero.deUnidades(-1, 'CRC') })).toThrowError(/negativo/);
  });

  it('archivar devuelve una copia archivada', () => {
    const c = crearCuenta({ ...base, nombre: 'BAC', tipo: 'activo' });
    const a = archivarCuenta(c);
    expect(a.archivada).toBe(true);
    expect(c.archivada).toBe(false);
  });
});
