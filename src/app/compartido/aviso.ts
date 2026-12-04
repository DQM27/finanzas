import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-aviso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="'aviso ' + tipo()" [attr.role]="tipo() === 'error' ? 'alert' : 'status'">
      <span>{{ mensaje() }}</span>
      @if (cerrable()) {
        <button type="button" aria-label="Cerrar" (click)="cerrar.emit()">✕</button>
      }
    </div>
  `,
  styles: `
    .aviso {
      display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem;
      padding: 0.65rem 0.85rem; border-radius: var(--radio);
      border: 1px solid; border-left-width: 4px; font-size: 0.88rem;
      background: var(--superficie);
    }
    .error { color: var(--deuda); border-color: var(--deuda); }
    .exito { color: var(--texto); border-color: var(--acento); }
    .info { color: var(--texto-tenue); border-color: var(--borde-fuerte); }
    button { background: none; border: none; color: inherit; cursor: pointer; font-size: 0.85rem; }
  `,
})
export class Aviso {
  readonly tipo = input<'error' | 'exito' | 'info'>('info');
  readonly mensaje = input.required<string>();
  readonly cerrable = input(false);
  readonly cerrar = output();
}
