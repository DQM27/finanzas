import { TestBed } from '@angular/core/testing';
import { Dinero } from '../../domain/dinero';
import { Monto } from './monto';
import { totalPorMoneda } from './tabla-financiera';

describe('Monto', () => {
  it('formatea y marca en rojo una deuda', async () => {
    const fixture = TestBed.createComponent(Monto);
    fixture.componentRef.setInput('dinero', Dinero.deUnidades(102500, 'CRC'));
    fixture.componentRef.setInput('tono', 'deuda');
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent?.trim()).toBe('₡102.500');
    expect(el.classList).toContain('deuda');
  });

  it('en tono auto, un negativo sale en rojo', async () => {
    const fixture = TestBed.createComponent(Monto);
    fixture.componentRef.setInput('dinero', Dinero.deCentimos(-557546, 'USD'));
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).classList).toContain('deuda');
  });
});

describe('totalPorMoneda (pie de TablaFinanciera)', () => {
  it('suma en céntimos exactos y no mezcla monedas', () => {
    const filas = [{ moneda: 'CRC' }, { moneda: 'CRC' }, { moneda: 'USD' }];
    expect(totalPorMoneda([10, 20, 22454], filas, 'moneda')).toBe('₡0,30 · $224,54');
  });
});
