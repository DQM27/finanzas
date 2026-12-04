import { ChangeDetectionStrategy, Component, computed, forwardRef, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import type { Categoria, Grupo, TipoCategoria } from '../../domain/categoria';
import { categoriaUsable } from '../../domain/categoria';
import { Campo } from './campo';

/**
 * Selector de categoría agrupado por grupo y filtrado por tipo (gasto o
 * ingreso). Solo ofrece categorías usables: activas y de grupos activos.
 */
@Component({
  selector: 'app-selector-categoria',
  imports: [Campo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectorCategoria), multi: true }],
  template: `
    <app-campo [etiqueta]="etiqueta()" [para]="id()">
      <select [id]="id()" [value]="valor()" [disabled]="deshabilitado()"
              (change)="alElegir($event)" (blur)="alTocado()">
        <option value="" disabled [selected]="valor() === ''">Elegir categoría…</option>
        @for (g of opciones(); track g.grupo.id) {
          <optgroup [label]="g.grupo.nombre">
            @for (c of g.categorias; track c.id) {
              <option [value]="c.id" [selected]="c.id === valor()">{{ c.nombre }}</option>
            }
          </optgroup>
        }
      </select>
    </app-campo>
  `,
})
export class SelectorCategoria implements ControlValueAccessor {
  readonly etiqueta = input('Categoría');
  readonly id = input.required<string>();
  readonly tipo = input.required<TipoCategoria>();
  readonly grupos = input.required<readonly Grupo[]>();
  readonly categorias = input.required<readonly Categoria[]>();

  protected readonly valor = signal('');
  protected readonly deshabilitado = signal(false);

  protected readonly opciones = computed(() =>
    this.grupos()
      .filter((g) => g.tipo === this.tipo() && !g.archivado)
      .map((grupo) => ({
        grupo,
        categorias: this.categorias().filter((c) => c.grupoId === grupo.id && categoriaUsable(c, grupo)),
      }))
      .filter((g) => g.categorias.length > 0),
  );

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
