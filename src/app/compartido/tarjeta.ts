import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Contenedor de sección. Las acciones del encabezado se proyectan con el
 * atributo `tarjetaAcciones` (nombre propio para no chocar con inputs de hijos).
 */
@Component({
  selector: 'app-tarjeta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      @if (titulo()) {
        <header>
          <h2>{{ titulo() }}</h2>
          <div class="acciones"><ng-content select="[tarjetaAcciones]" /></div>
        </header>
      }
      <ng-content />
    </section>
  `,
  styles: `
    :host { display: block; }
    section {
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      padding: 0.75rem 0.9rem;
    }
    header {
      display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
      margin: 0 0 0.7rem; padding-bottom: 0.55rem; min-height: 2.25rem;
      border-bottom: 2px solid var(--borde-fuerte);
    }
    h2 {
      margin: 0; font-size: 0.72rem; font-weight: 600;
      text-transform: uppercase; letter-spacing: 0.1em; color: var(--texto-tenue);
    }
    .acciones { display: flex; gap: 0.5rem; }
  `,
})
export class Tarjeta {
  readonly titulo = input<string>();
}
