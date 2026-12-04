import { describe, expect, it } from 'vitest';
import { archivarCategoria, crearCategoria, crearGrupo } from '../../src/domain/categoria';
import { archivarCuenta, crearCuenta } from '../../src/domain/cuenta';
import { Dinero } from '../../src/domain/dinero';
import { fechaISO } from '../../src/domain/fecha';
import { crearMovimiento } from '../../src/domain/movimiento';

const apertura = fechaISO('2026-12-01');
const dia = fechaISO('2026-12-03');
const crc = (n: number) => Dinero.deUnidades(n, 'CRC');
const usd = (n: number) => Dinero.deUnidades(n, 'USD');

const bac = crearCuenta({ id: 'bac', nombre: 'BAC', tipo: 'activo', moneda: 'CRC',
  saldoApertura: crc(100000), fechaApertura: apertura });
const tasaCero = crearCuenta({ id: 'tc', nombre: 'Tasa Cero', tipo: 'deuda', moneda: 'CRC',
  acreedor: 'Amigo', saldoApertura: crc(116000), fechaApertura: apertura });
const moto = crearCuenta({ id: 'moto', nombre: 'Moto', tipo: 'deuda', moneda: 'USD',
  acreedor: 'Agencia', saldoApertura: usd(5800), fechaApertura: apertura });

const hogar = crearGrupo({ id: 'g1', nombre: 'Hogar', tipo: 'gasto' });
const ingresos = crearGrupo({ id: 'g2', nombre: 'Ingresos', tipo: 'ingreso' });
const luz = crearCategoria({ id: 'luz', grupo: hogar, nombre: 'Luz', naturaleza: 'necesidad' });
const salario = crearCategoria({ id: 'sal', grupo: ingresos, nombre: 'Salario' });

type DatosGasto = Extract<Parameters<typeof crearMovimiento>[0], { tipo: 'gasto' }>;
const gasto = (extra: Partial<DatosGasto> = {}) =>
  crearMovimiento({ tipo: 'gasto', id: 'm', fecha: dia, origen: bac, monto: crc(1), categoria: luz, ...extra });

describe('crearMovimiento', () => {
  it('ingreso solo a una cuenta de activo', () => {
    expect(crearMovimiento({ tipo: 'ingreso', id: 'm', fecha: dia, destino: bac, monto: crc(1), categoria: salario }).tipo)
      .toBe('ingreso');
    expect(() => crearMovimiento({ tipo: 'ingreso', id: 'm', fecha: dia, destino: tasaCero, monto: crc(1), categoria: salario }))
      .toThrowError(/activo/);
  });

  it('gasto desde una deuda es una compra financiada (permitido)', () => {
    expect(gasto({ origen: tasaCero, monto: crc(5000) }).tipo).toBe('gasto');
  });

  it('monto siempre positivo y en la moneda de la cuenta', () => {
    expect(() => gasto({ monto: crc(0) })).toThrowError(/mayor que cero/);
    expect(() => gasto({ monto: usd(1) })).toThrowError(/en CRC/);
  });

  it('transferencia entre cuentas distintas', () => {
    expect(() => crearMovimiento({ tipo: 'transferencia', id: 'm', fecha: dia,
      origen: bac, destino: bac, monto: crc(1) })).toThrowError(/distintas/);
  });

  it('misma moneda: el monto recibido es el enviado', () => {
    const m = crearMovimiento({ tipo: 'transferencia', id: 'm', fecha: dia,
      origen: bac, destino: tasaCero, monto: crc(18500) });
    expect(m.tipo === 'transferencia' && m.montoDestino.esIgual(crc(18500))).toBe(true);
    expect(() => crearMovimiento({ tipo: 'transferencia', id: 'm', fecha: dia,
      origen: bac, destino: tasaCero, monto: crc(100), montoDestino: crc(90) })).toThrowError(/igual/);
  });

  it('distinta moneda: exige el monto recibido en la moneda destino', () => {
    expect(() => crearMovimiento({ tipo: 'transferencia', id: 'm', fecha: dia,
      origen: bac, destino: moto, monto: crc(116000) })).toThrowError(/USD/);
    const m = crearMovimiento({ tipo: 'transferencia', id: 'm', fecha: dia,
      origen: bac, destino: moto, monto: crc(116000), montoDestino: usd(224.54) });
    expect(m.tipo === 'transferencia' && m.montoDestino.centimos).toBe(22454);
  });

  it('no acepta fechas anteriores a la apertura ni cuentas archivadas', () => {
    expect(() => gasto({ fecha: fechaISO('2026-11-30') })).toThrowError(/se abrió/);
    expect(() => gasto({ origen: archivarCuenta(bac) })).toThrowError(/archivada/);
  });

  it('limita la descripción a 200 caracteres', () => {
    expect(() => gasto({ descripcion: 'x'.repeat(201) })).toThrowError(/200/);
  });
});

describe('crearMovimiento · categorías', () => {
  it('guarda la categoría en ingresos y gastos', () => {
    const m = gasto();
    expect(m.tipo === 'gasto' && m.categoriaId).toBe('luz');
  });

  it('la categoría debe ser del mismo tipo que el movimiento', () => {
    expect(() => gasto({ categoria: salario })).toThrowError(/de ingreso, no de gasto/);
    expect(() => crearMovimiento({ tipo: 'ingreso', id: 'm', fecha: dia, destino: bac, monto: crc(1), categoria: luz }))
      .toThrowError(/de gasto, no de ingreso/);
  });

  it('no acepta una categoría archivada', () => {
    expect(() => gasto({ categoria: archivarCategoria(luz) })).toThrowError(/archivada/);
  });
});
