import { describe, expect, it } from 'vitest';
import { formatearCentimos, formatearFecha, interpretarMonto } from '../../src/app/compartido/formato';

describe('formatearCentimos', () => {
  it('miles con punto, sin decimales si son cero', () => {
    expect(formatearCentimos(23222500, 'CRC')).toBe('₡232.225');
    expect(formatearCentimos(125000000, 'CRC')).toBe('₡1.250.000');
  });

  it('dos decimales cuando hay céntimos, y signo menos', () => {
    expect(formatearCentimos(22454, 'USD')).toBe('$224,54');
    expect(formatearCentimos(-557546, 'USD')).toBe('−$5.575,46');
  });
});

describe('interpretarMonto', () => {
  it.each([
    ['232225', 232225],
    ['232.225', 232225],
    ['232,225', 232225],
    ['1.250.000', 1250000],
    ['1,250,000', 1250000],
    ['224,54', 224.54],
    ['224.54', 224.54],
    ['1.250,50', 1250.5],
    ['1,250.50', 1250.5],
    ['₡ 18 500', 18500],
  ])('"%s" → %d', (texto, esperado) => {
    expect(interpretarMonto(texto)).toBe(esperado);
  });

  it.each(['', 'abc', '12,3456', '-5', '1.2.3,4,5x'])('"%s" no es válido', (texto) => {
    expect(interpretarMonto(texto)).toBeNull();
  });
});

describe('formatearFecha', () => {
  it('omite el año si es el actual', () => {
    expect(formatearFecha('2026-12-03', 2026)).toBe('3 dic');
    expect(formatearFecha('2025-09-15', 2026)).toBe('15 set 2025');
  });
});
