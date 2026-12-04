import { describe, expect, it } from 'vitest';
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

describe('crearMovimiento', () => {
  it('ingreso solo a una cuenta de activo', () => {
    expect(crearMovimiento({ tipo: 'ingreso', id: 'm', fecha: dia, destino: bac, monto: crc(1) }).tipo)
      .toBe('ingreso');
    expect(() => crearMovimiento({ tipo: 'ingreso', id: 'm', fecha: dia, destino: tasaCero, monto: crc(1) }))
      .toThrowError(/activo/);
  });

  it('gasto desde una deuda es una compra financiada (permitido)', () => {
    const m = crearMovimiento({ tipo: 'gasto', id: 'm', fecha: dia, origen: tasaCero, monto: crc(5000) });
    expect(m.tipo).toBe('gasto');
  });

  it('monto siempre positivo y en la moneda de la cuenta', () => {
    expect(() => crearMovimiento({ tipo: 'gasto', id: 'm', fecha: dia, origen: bac, monto: crc(0) }))
      .toThrowError(/mayor que cero/);
    expect(() => crearMovimiento({ tipo: 'gasto', id: 'm', fecha: dia, origen: bac, monto: usd(1) }))
      .toThrowError(/en CRC/);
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
    expect(() => crearMovimiento({ tipo: 'gasto', id: 'm', fecha: fechaISO('2026-11-30'),
      origen: bac, monto: crc(1) })).toThrowError(/se abrió/);
    expect(() => crearMovimiento({ tipo: 'gasto', id: 'm', fecha: dia,
      origen: archivarCuenta(bac), monto: crc(1) })).toThrowError(/archivada/);
  });

  it('limita la descripción a 200 caracteres', () => {
    expect(() => crearMovimiento({ tipo: 'gasto', id: 'm', fecha: dia, origen: bac,
      monto: crc(1), descripcion: 'x'.repeat(201) })).toThrowError(/200/);
  });
});
