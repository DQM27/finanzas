import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';

/**
 * Envoltorio de todo campo de formulario: etiqueta, control y ayuda.
 * Sin encapsulación de estilos para dar forma uniforme a input/select proyectados.
 */
@Component({
  selector: 'app-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <label class="campo-etiqueta" [attr.for]="para()">{{ etiqueta() }}</label>
    <ng-content />
    @if (ayuda()) {
      <small class="campo-ayuda" [class.campo-error]="error()">{{ ayuda() }}</small>
    }
  `,
  host: { class: 'campo' },
  styles: `
    .campo { display: flex; flex-direction: column; gap: 0.35rem; }
    .campo-etiqueta {
      font-size: 0.7rem; font-weight: 600; text-transform: uppercase;
      letter-spacing: 0.1em; color: var(--texto-tenue);
    }
    .campo-ayuda { color: var(--texto-tenue); font-size: 0.8rem; }
    .campo-ayuda.campo-error { color: var(--deuda); }
    .campo input, .campo select {
      width: 100%; box-sizing: border-box;
      background: var(--fondo); color: var(--texto);
      border: 1px solid var(--borde-fuerte); border-radius: var(--radio);
      padding: 0.7rem 0.8rem; font: inherit;
      font-size: 1rem; /* 16px: evita el zoom automático de iOS */
    }
    .campo input:focus, .campo select:focus { outline: 2px solid var(--acento); outline-offset: -1px; }
    /* Safari iOS da al input de fecha un ancho mínimo propio y lo centra:
       se le quita la apariencia nativa para que respete el ancho del campo. */
    .campo input[type='date'] {
      color-scheme: dark;
      -webkit-appearance: none;
      appearance: none;
      display: block;
      min-width: 0;
      max-width: 100%;
      min-height: 2.9rem;
      text-align: left;
    }
    .campo input[type='date']::-webkit-date-and-time-value { text-align: left; margin: 0; }
    .campo input[type='date']::-webkit-datetime-edit { padding: 0; }
  `,
})
export class Campo {
  readonly etiqueta = input.required<string>();
  readonly para = input.required<string>();
  readonly ayuda = input<string | null>(null);
  readonly error = input(false);
}
