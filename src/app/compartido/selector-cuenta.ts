import { ChangeDetectionStrategy, Component, computed, forwardRef, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import type { Cuenta } from '../../domain/cuenta';
import { Campo } from './campo';

/** Selector de cuenta agrupado (mis cuentas / deudas), integrado a formularios. */
@Component({
  selector: 'app-selector-cuenta',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectorCuenta), multi: true }],
  template: `
    <app-campo [etiqueta]="etiqueta()" [para]="id()">
      <select [id]="id()" [value]="valor()" [disabled]="deshabilitado()"
              (change)="alElegir($event)" (blur)="alTocado()">
        <option value="" disabled [selected]="valor() === ''">Elegir cuenta…</option>
        @if (activos().length) {
          <optgroup label="Mis cuentas">
            @for (c of activos(); track c.id) {
              <option [value]="c.id" [selected]="c.id === valor()">{{ c.nombre }} ({{ c.moneda }})</option>
            }
          </optgroup>
        }
        @if (deudas().length) {
          <optgroup label="Deudas">
            @for (c of deudas(); track c.id) {
              <option [value]="c.id" [selected]="c.id === valor()">{{ c.nombre }} · {{ c.acreedor }} ({{ c.moneda }})</option>
            }
          </optgroup>
        }
      </select>
    </app-campo>
  `,
})
export class SelectorCuenta implements ControlValueAccessor {
  readonly etiqueta = input.required<string>();
  readonly id = input.required<string>();
  readonly cuentas = input.required<readonly Cuenta[]>();
  readonly excluir = input<string>('');

  protected readonly valor = signal('');
  protected readonly deshabilitado = signal(false);

  private readonly visibles = computed(() => this.cuentas().filter((c) => c.id !== this.excluir()));
  protected readonly activos = computed(() => this.visibles().filter((c) => c.tipo === 'activo'));
  protected readonly deudas = computed(() => this.visibles().filter((c) => c.tipo === 'deuda'));

  private alCambiar: (v: string) => void = () => {};
  protected alTocado: () => void = () => {};

  protected alElegir(e: Event): void {
    this.valor.set((e.target as HTMLSelectElement).value);
    this.alCambiar(this.valor());
  }

  writeValue(v: string | null): void { this.valor.set(v ?? ''); }
  registerOnChange(fn: (v: string) => void): void { this.alCambiar = fn; }
  registerOnTouched(fn: () => void): void { this.alTocado = fn; }
  setDisabledState(d: boolean): void { this.deshabilitado.set(d); }
}
