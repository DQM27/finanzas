import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Dinero } from '../../domain/dinero';
import { formatearDinero } from './formato';

/** Único componente que dibuja dinero: formato, color y peso en un solo lugar. */
@Component({
  selector: 'app-monto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  host: {
    '[class]': '"monto " + color() + " " + tamano()',
    '[class.fuerte]': 'fuerte()',
  },
  styles: `
    :host { font-variant-numeric: tabular-nums; white-space: nowrap; }
    :host(.fuerte) { font-weight: 700; }
    :host(.deuda) { color: var(--deuda); }
    :host(.positivo) { color: var(--acento); }
    :host(.neutro) { color: var(--texto); }
    :host(.grande) { font-size: 1.5rem; font-weight: 700; letter-spacing: -0.01em; }
    :host(.pequeno) { font-size: 0.85rem; }
  `,
})
export class Monto {
  readonly dinero = input.required<Dinero>();
  /** deuda: rojo · positivo: acento · neutro: texto · auto: rojo si es negativo */
  readonly tono = input<'auto' | 'deuda' | 'positivo' | 'neutro'>('auto');
  readonly tamano = input<'normal' | 'grande' | 'pequeno'>('normal');
  readonly fuerte = input(false);

  protected readonly texto = computed(() => formatearDinero(this.dinero()));
  protected readonly color = computed(() => {
    const t = this.tono();
    return t === 'auto' ? (this.dinero().esNegativo() ? 'deuda' : 'neutro') : t;
  });
}
