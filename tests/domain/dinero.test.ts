import { describe, expect, it } from 'vitest';
import { Dinero } from '../../src/domain/dinero';
import { ErrorDominio } from '../../src/domain/errores';

describe('Dinero', () => {
  it('suma exacta donde los decimales fallan (0,1 + 0,2)', () => {
    const r = Dinero.deUnidades(0.1, 'CRC').sumar(Dinero.deUnidades(0.2, 'CRC'));
    expect(r.esIgual(Dinero.deUnidades(0.3, 'CRC'))).toBe(true);
    expect(r.centimos).toBe(30);
  });

  it('convierte unidades a céntimos redondeando a 2 decimales', () => {
    expect(Dinero.deUnidades(232225, 'CRC').centimos).toBe(23222500);
    expect(Dinero.deUnidades(224.545, 'USD').centimos).toBe(22455);
  });

  it('no mezcla monedas', () => {
    const colones = Dinero.deUnidades(100, 'CRC');
    const dolares = Dinero.deUnidades(1, 'USD');
    expect(() => colones.sumar(dolares)).toThrowError(ErrorDominio);
    expect(() => colones.restar(dolares)).toThrowError(/CRC y USD/);
  });

  it('rechaza céntimos no enteros o fuera de rango seguro', () => {
    expect(() => Dinero.deCentimos(1.5, 'CRC')).toThrowError(ErrorDominio);
    expect(() => Dinero.deCentimos(Number.MAX_SAFE_INTEGER + 1, 'CRC')).toThrowError(ErrorDominio);
    expect(() => Dinero.deUnidades(Number.NaN, 'CRC')).toThrowError(ErrorDominio);
  });

  it('es inmutable: operar devuelve un valor nuevo', () => {
    const a = Dinero.deUnidades(10, 'CRC');
    a.sumar(Dinero.deUnidades(5, 'CRC'));
    expect(a.unidades).toBe(10);
  });
});
