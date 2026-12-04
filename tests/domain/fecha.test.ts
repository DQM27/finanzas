import { describe, expect, it } from 'vitest';
import { fechaISO, hoyEnCostaRica } from '../../src/domain/fecha';

describe('FechaISO', () => {
  it('acepta fechas reales', () => {
    expect(fechaISO('2026-12-15')).toBe('2026-12-15');
    expect(fechaISO('2028-02-29')).toBe('2028-02-29');
  });

  it('rechaza formatos o fechas inexistentes', () => {
    expect(() => fechaISO('15/12/2026')).toThrowError(/AAAA-MM-DD/);
    expect(() => fechaISO('2026-02-30')).toThrowError(/no existe/);
    expect(() => fechaISO('2027-02-29')).toThrowError(/no existe/);
  });

  it('calcula "hoy" en hora de Costa Rica, no en UTC', () => {
    // 3 dic 2026, 23:30 en Costa Rica = 4 dic 05:30 UTC
    expect(hoyEnCostaRica(new Date('2026-12-04T05:30:00Z'))).toBe('2026-12-03');
  });
});
