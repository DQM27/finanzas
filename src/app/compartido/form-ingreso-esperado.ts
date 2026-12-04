import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EstadoService } from '../core/estado.service';
import { Boton } from './boton';
import { Campo } from './campo';
import { CampoMonto } from './campo-monto';
import { SelectorCategoria } from './selector-categoria';
import { SelectorCuenta } from './selector-cuenta';

export interface ValorIngresoEsperado {
  nombre: string;
  categoriaId: string;
  cuentaId: string;
  monto: number;
  quincena: 1 | 2 | null;
}

/**
 * Formulario de un ingreso esperado (fijo o puntual). Solo arma el valor;
 * quien lo usa decide qué caso de uso llamar. Se limpia con `reiniciar()`.
 */
@Component({
  selector: 'app-form-ingreso-esperado',
  imports: [ReactiveFormsModule, Boton, Campo, CampoMonto, SelectorCategoria, SelectorCuenta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()">
      <app-campo etiqueta="Nombre" [para]="prefijo() + '-nombre'">
        <input [id]="prefijo() + '-nombre'" formControlName="nombre" maxlength="60" [placeholder]="ejemplo()" />
      </app-campo>
      <app-selector-categoria [id]="prefijo() + '-cat'" formControlName="categoriaId" tipo="ingreso"
        [grupos]="estado.grupos()" [categorias]="estado.categorias()" />
      <app-selector-cuenta [id]="prefijo() + '-cta'" formControlName="cuentaId" etiqueta="Entra a" [cuentas]="cuentasActivo()" />
      <app-campo-monto [id]="prefijo() + '-monto'" formControlName="monto" [moneda]="moneda()" etiqueta="Monto esperado" />
      @if (conQuincena()) {
        <app-campo etiqueta="¿En qué quincena?" [para]="prefijo() + '-q'">
          <select [id]="prefijo() + '-q'" formControlName="quincena">
            <option value="ambas">En las dos</option>
            <option value="1">Solo en la Q1 (mitad de mes)</option>
            <option value="2">Solo en la Q2 (fin de mes)</option>
          </select>
        </app-campo>
      }
      <button appBoton type="submit" [ancho]="true" [disabled]="!valido()">{{ textoBoton() }}</button>
    </form>
  `,
  styles: `form { display: grid; gap: 0.85rem; }`,
})
export class FormIngresoEsperado {
  protected readonly estado = inject(EstadoService);

  readonly prefijo = input.required<string>();
  readonly conQuincena = input(false);
  readonly textoBoton = input('Guardar');
  readonly ejemplo = input('Ej. Salario neto');
  readonly guardar = output<ValorIngresoEsperado>();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(60)]],
    categoriaId: [''],
    cuentaId: [''],
    monto: [null as number | null],
    quincena: ['ambas' as 'ambas' | '1' | '2'],
  });

  private readonly v = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly cuentasActivo = computed(() =>
    this.estado.cuentasActivas().filter((c) => c.tipo === 'activo'),
  );
  protected readonly moneda = computed(() => this.estado.cuenta(this.v().cuentaId ?? '')?.moneda ?? 'CRC');
  protected readonly valido = computed(() => {
    const v = this.v();
    return Boolean(v.nombre?.trim() && v.categoriaId && v.cuentaId) && (v.monto ?? 0) > 0;
  });

  protected enviar(): void {
    if (!this.valido()) return;
    const v = this.form.getRawValue();
    this.guardar.emit({
      nombre: v.nombre,
      categoriaId: v.categoriaId,
      cuentaId: v.cuentaId,
      monto: v.monto ?? 0,
      quincena: v.quincena === 'ambas' ? null : (Number(v.quincena) as 1 | 2),
    });
  }

  reiniciar(): void {
    this.form.patchValue({ nombre: '', monto: null });
  }
}
