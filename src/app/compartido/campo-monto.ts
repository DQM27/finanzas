import { ChangeDetectionStrategy, Component, computed, forwardRef, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Dinero, type Moneda } from '../../domain/dinero';
import { Campo } from './campo';
import { formatearDinero, interpretarMonto } from './formato';

/**
 * Campo de monto integrado a los formularios de Angular (ControlValueAccessor).
 * Valor: número en unidades o null. Muestra debajo exactamente lo que se guardará.
 */
@Component({
  selector: 'app-campo-monto',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CampoMonto), multi: true }],
  template: `
    <app-campo [etiqueta]="etiqueta()" [para]="id()" [ayuda]="ayuda()" [error]="invalido()">
      <div class="entrada">
        <span class="simbolo">{{ moneda() === 'CRC' ? '₡' : '$' }}</span>
        <input
          [id]="id()" inputmode="decimal" autocomplete="off" placeholder="0"
          [value]="texto()" [disabled]="deshabilitado()"
          (input)="alEscribir($event)" (blur)="alTocar()" />
      </div>
    </app-campo>
  `,
  styles: `
    .entrada { position: relative; }
    .simbolo {
      position: absolute; left: 0.8rem; top: 50%; transform: translateY(-50%);
      color: var(--texto-tenue); pointer-events: none;
    }
    .entrada input {
      padding-left: 1.8rem !important; font-size: 1.2rem !important;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class CampoMonto implements ControlValueAccessor {
  readonly etiqueta = input.required<string>();
  readonly id = input.required<string>();
  readonly moneda = input.required<Moneda>();
  readonly permitirCero = input(false);

  protected readonly texto = signal('');
  protected readonly deshabilitado = signal(false);
  private readonly valor = signal<number | null>(null);

  protected readonly invalido = computed(() => {
    if (this.texto().trim() === '') return false;
    const v = this.valor();
    return v === null || (v === 0 && !this.permitirCero());
  });

  protected readonly ayuda = computed(() => {
    if (this.texto().trim() === '') return null;
    const v = this.valor();
    if (v === null) return 'Monto no válido';
    if (v === 0 && !this.permitirCero()) return 'Debe ser mayor que cero';
    return `Se guardará: ${formatearDinero(Dinero.deUnidades(v, this.moneda()))}`;
  });

  private alCambiar: (v: number | null) => void = () => {};
  private alTocado: () => void = () => {};

  protected alEscribir(e: Event): void {
    const texto = (e.target as HTMLInputElement).value;
    this.texto.set(texto);
    this.valor.set(interpretarMonto(texto));
    this.alCambiar(this.valor());
  }

  protected alTocar(): void {
    this.alTocado();
  }

  writeValue(v: number | null): void {
    this.valor.set(v);
    this.texto.set(v === null || v === undefined ? '' : String(v));
  }
  registerOnChange(fn: (v: number | null) => void): void { this.alCambiar = fn; }
  registerOnTouched(fn: () => void): void { this.alTocado = fn; }
  setDisabledState(d: boolean): void { this.deshabilitado.set(d); }
}
