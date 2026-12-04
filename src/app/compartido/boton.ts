import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Se aplica sobre un <button> nativo (`<button appBoton>`), así conserva
 * toda la accesibilidad del elemento real: teclado, foco, type, disabled.
 */
@Component({
  selector: 'button[appBoton]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'boton',
    '[class]': '"boton " + variante()',
    '[class.ancho]': 'ancho()',
  },
  styles: `
    :host {
      border: 1px solid transparent;
      border-radius: var(--radio);
      padding: 0.65rem 1rem;
      font: inherit;
      font-weight: 600;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      cursor: pointer;
      transition: background-color 0.15s, border-color 0.15s;
    }
    :host(:disabled) { opacity: 0.45; cursor: not-allowed; }
    :host(.ancho) { width: 100%; }
    :host(.primario) { background: var(--acento); color: var(--sobre-acento); }
    :host(.primario:hover:not(:disabled)) { background: var(--acento-hover); }
    :host(.secundario) { background: transparent; color: var(--texto); border-color: var(--borde-fuerte); }
    :host(.secundario:hover:not(:disabled)) { background: var(--superficie-2); }
    :host(.peligro) { background: transparent; color: var(--deuda); border-color: var(--deuda); }
    :host(.fantasma) { background: transparent; color: var(--texto-tenue); padding: 0.35rem 0.5rem; }
    :host(.fantasma:hover:not(:disabled)) { color: var(--texto); }
  `,
})
export class Boton {
  readonly variante = input<'primario' | 'secundario' | 'peligro' | 'fantasma'>('primario');
  readonly ancho = input(false);
}
