import { describe, expect, it } from 'vitest';
import { crearCategoria, crearGrupo } from '../../src/domain/categoria';
import { crearCuenta } from '../../src/domain/cuenta';
import { Dinero } from '../../src/domain/dinero';
import { fechaISO as f } from '../../src/domain/fecha';
import { aplicaEn, crearIngresoFijo, crearIngresoPuntual } from '../../src/domain/ingreso-esperado';
import type { Movimiento } from '../../src/domain/movimiento';
import { crearPeriodo, diaAnterior, quincenaDePeriodo, quincenaQueContiene } from '../../src/domain/periodo';
import { resumirQuincena } from '../../src/domain/resumen-quincena';

const crc = (n: number) => Dinero.deUnidades(n, 'CRC');
const periodo = (id: string, mes: number, q: 1 | 2, pago: string, oficial = true) =>
  crearPeriodo({ id, anio: 2026, mes, quincena: q, inicioCorte: f('2026-01-01'), finCorte: f('2026-01-01'),
    reportarAntes: f('2026-01-01'), fechaPago: f(pago), oficial });

// Calendario real de la hoja (noviembre y diciembre 2026)
const calendario = [
  periodo('dic-1', 12, 1, '2026-12-15'),
  periodo('nov-1', 11, 1, '2026-11-13'),
  periodo('nov-2', 11, 2, '2026-11-30'),
  periodo('dic-2', 12, 2, '2026-12-30'),
];

describe('periodos y quincenas (de pago a pago)', () => {
  it('valida el orden de las fechas', () => {
    expect(() => crearPeriodo({ id: 'x', anio: 2026, mes: 12, quincena: 1, inicioCorte: f('2026-11-14'),
      finCorte: f('2026-12-01'), reportarAntes: f('2026-12-20'), fechaPago: f('2026-12-15'), oficial: true }))
      .toThrowError(/en orden/);
    expect(() => periodo('x', 12, 3 as 1, '2026-12-15')).toThrowError(/1 o 2/);
  });

  it('día anterior cruza meses y años', () => {
    expect(diaAnterior(f('2026-12-01'))).toBe('2026-11-30');
    expect(diaAnterior(f('2027-01-01'))).toBe('2026-12-31');
    expect(diaAnterior(f('2028-03-01'))).toBe('2028-02-29');
  });

  it('la quincena va del pago al día antes del siguiente pago', () => {
    const q = quincenaQueContiene(calendario, f('2026-12-03'));
    expect(q?.periodo.id).toBe('nov-2');
    expect([q?.desde, q?.hasta]).toEqual(['2026-11-30', '2026-12-14']);
    expect([q?.anterior?.id, q?.siguiente?.id]).toEqual(['nov-1', 'dic-1']);
  });

  it('el día de pago ya pertenece a la quincena nueva', () => {
    expect(quincenaQueContiene(calendario, f('2026-12-15'))?.periodo.id).toBe('dic-1');
    expect(quincenaQueContiene(calendario, f('2026-12-14'))?.periodo.id).toBe('nov-2');
  });

  it('fuera del calendario: null antes del primer pago; sin "hasta" después del último', () => {
    expect(quincenaQueContiene(calendario, f('2026-11-01'))).toBeNull();
    expect(quincenaDePeriodo(calendario, 'dic-2')?.hasta).toBeNull();
  });
});

const bac = crearCuenta({ id: 'bac', nombre: 'BAC', tipo: 'activo', moneda: 'CRC', saldoApertura: crc(0), fechaApertura: f('2026-11-01') });
const moto = crearCuenta({ id: 'moto', nombre: 'Moto', tipo: 'deuda', moneda: 'CRC', acreedor: 'Agencia', saldoApertura: crc(0), fechaApertura: f('2026-11-01') });
const amigo = crearCuenta({ id: 'tc', nombre: 'Tasa Cero', tipo: 'deuda', moneda: 'CRC', acreedor: 'Amigo', saldoApertura: crc(0), fechaApertura: f('2026-11-01') });
const ingresos = crearGrupo({ id: 'gi', nombre: 'Ingresos', tipo: 'ingreso' });
const hogar = crearGrupo({ id: 'gh', nombre: 'Hogar', tipo: 'gasto' });
const salario = crearCategoria({ id: 'salario', grupo: ingresos, nombre: 'Salario' });
const aportes = crearCategoria({ id: 'aportes', grupo: ingresos, nombre: 'Aportes familiares' });
const extras = crearCategoria({ id: 'extras', grupo: ingresos, nombre: 'Extras' });
const casa = crearCategoria({ id: 'casa', grupo: hogar, nombre: 'Casa', naturaleza: 'necesidad' });

describe('ingresos esperados', () => {
  it('validan categoría de ingreso, cuenta de activo y moneda', () => {
    const base = { id: 'i', nombre: 'Salario neto', categoria: salario, cuenta: bac, monto: crc(232225), quincena: null };
    expect(crearIngresoFijo(base).activo).toBe(true);
    expect(() => crearIngresoFijo({ ...base, categoria: casa })).toThrowError(/no es una categoría de ingreso/);
    expect(() => crearIngresoFijo({ ...base, cuenta: moto })).toThrowError(/activo/);
    expect(() => crearIngresoFijo({ ...base, monto: Dinero.deUnidades(1, 'USD') })).toThrowError(/CRC/);
    expect(() => crearIngresoFijo({ ...base, nombre: ' ' })).toThrowError(/60/);
  });

  it('un fijo aplica en ambas quincenas o solo en la suya; desactivado no aplica', () => {
    const ambas = crearIngresoFijo({ id: 'a', nombre: 'Salario', categoria: salario, cuenta: bac, monto: crc(1), quincena: null });
    const q2 = { ...ambas, quincena: 2 as const };
    expect([aplicaEn(ambas, calendario[0]!), aplicaEn(ambas, calendario[2]!)]).toEqual([true, true]);
    expect([aplicaEn(q2, calendario[1]!), aplicaEn(q2, calendario[2]!)]).toEqual([false, true]);
    expect(aplicaEn({ ...ambas, activo: false }, calendario[2]!)).toBe(false);
  });
});

describe('resumirQuincena · quincena del 30 nov al 14 dic', () => {
  const quincena = quincenaDePeriodo(calendario, 'nov-2')!;
  const fijos = [
    crearIngresoFijo({ id: 'f1', nombre: 'Salario neto', categoria: salario, cuenta: bac, monto: crc(232225), quincena: null }),
    crearIngresoFijo({ id: 'f2', nombre: 'Papá', categoria: aportes, cuenta: bac, monto: crc(65000), quincena: 1 }),
    crearIngresoFijo({ id: 'f3', nombre: 'Mamá', categoria: aportes, cuenta: bac, monto: crc(120000), quincena: 2 }),
  ];
  const puntuales = [
    crearIngresoPuntual({ id: 'p1', nombre: 'Aguinaldo', categoria: aportes, cuenta: bac, monto: crc(469000), periodo: calendario[2]! }),
    crearIngresoPuntual({ id: 'p2', nombre: 'Otro mes', categoria: aportes, cuenta: bac, monto: crc(1), periodo: calendario[0]! }),
  ];
  const mov = (m: Partial<Movimiento> & Pick<Movimiento, 'tipo'>): Movimiento => ({ id: Math.random().toString(), descripcion: '', fecha: f('2026-12-01'), ...m } as Movimiento);
  const movimientos: Movimiento[] = [
    mov({ tipo: 'ingreso', fecha: f('2026-11-30'), destinoId: 'bac', monto: crc(232225), categoriaId: 'salario' }),
    mov({ tipo: 'ingreso', fecha: f('2026-12-02'), destinoId: 'bac', monto: crc(100000), categoriaId: 'aportes' }),
    mov({ tipo: 'ingreso', fecha: f('2026-12-05'), destinoId: 'bac', monto: crc(34468), categoriaId: 'extras' }),
    mov({ tipo: 'gasto', fecha: f('2026-12-01'), origenId: 'bac', monto: crc(330000), categoriaId: 'casa' }),
    mov({ tipo: 'gasto', fecha: f('2026-12-03'), origenId: 'tc', monto: crc(10000), categoriaId: 'casa' }),
    mov({ tipo: 'transferencia', fecha: f('2026-12-02'), origenId: 'bac', destinoId: 'moto', monto: crc(104000), montoDestino: crc(104000) }),
    // fuera de la quincena
    mov({ tipo: 'ingreso', fecha: f('2026-11-29'), destinoId: 'bac', monto: crc(999999), categoriaId: 'salario' }),
    mov({ tipo: 'gasto', fecha: f('2026-12-15'), origenId: 'bac', monto: crc(999999), categoriaId: 'casa' }),
  ];

  const r = resumirQuincena({ quincena, fijos, puntuales, movimientos, cuentas: [bac, moto, amigo] }).porMoneda[0]!;
  const cat = (id: string) => r.comparacion.find((c) => c.categoriaId === id)!;

  it('esperado: fijos de ambas quincenas y de la Q2, más los puntuales del periodo', () => {
    expect(r.esperado.unidades).toBe(232225 + 120000 + 469000);
    expect(cat('aportes').lineas.map((l) => l.nombre)).toEqual(['Mamá', 'Aguinaldo']);
  });

  it('compara por categoría: recibido, parcial, no planeado', () => {
    expect([cat('salario').estado, cat('salario').diferencia.unidades]).toEqual(['recibido', 0]);
    expect([cat('aportes').estado, cat('aportes').diferencia.unidades]).toEqual(['parcial', 100000 - 589000]);
    expect([cat('extras').estado, cat('extras').recibido.unidades]).toEqual(['no_planeado', 34468]);
  });

  it('flujo: separa gasto, pago a deudas y compras a crédito; la sobra es caja real', () => {
    expect(r.flujo.recibido.unidades).toBe(232225 + 100000 + 34468);
    expect(r.flujo.gastado.unidades).toBe(330000);
    expect(r.flujo.pagadoADeudas.unidades).toBe(104000);
    expect(r.flujo.comprasACredito.unidades).toBe(10000);
    expect(r.flujo.sobra.unidades).toBe(366693 - 330000 - 104000);
  });
});
