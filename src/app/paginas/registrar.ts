import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { EntradaMovimiento } from '../../application/casos-de-uso';
import type { Movimiento } from '../../domain/movimiento';
import { hoyEnCostaRica } from '../../domain/fecha';
import { Boton } from '../compartido/boton';
import { Campo } from '../compartido/campo';
import { CampoMonto } from '../compartido/campo-monto';
import { SelectorCategoria } from '../compartido/selector-categoria';
import { SelectorCuenta } from '../compartido/selector-cuenta';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

type Tipo = Movimiento['tipo'];

const AYUDA: Record<Tipo, string> = {
  gasto: 'Dinero que se va: comida, luz, una compra. Si lo pagó un acreedor, elige esa deuda.',
  ingreso: 'Dinero que entra a tu cuenta: salario, extras, un aporte.',
  transferencia: 'Dinero que cambia de lugar: pagar una cuota, abonar a una deuda, cambiar colones a dólares.',
};

@Component({
  selector: 'app-registrar',
  imports: [ReactiveFormsModule, RouterLink, Boton, Campo, CampoMonto, SelectorCategoria, SelectorCuenta, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registrar.html',
  styleUrl: './registrar.css',
})
export class Registrar {
  protected readonly estado = inject(EstadoService);
  protected readonly tipos: { valor: Tipo; texto: string }[] = [
    { valor: 'gasto', texto: 'Gasto' },
    { valor: 'ingreso', texto: 'Ingreso' },
    { valor: 'transferencia', texto: 'Transferencia' },
  ];

  protected readonly form = inject(FormBuilder).nonNullable.group({
    tipo: ['gasto' as Tipo],
    origenId: [''],
    destinoId: [''],
    categoriaId: [''],
    monto: [null as number | null, Validators.required],
    montoDestino: [null as number | null],
    fecha: [hoyEnCostaRica(), Validators.required],
    descripcion: ['', Validators.maxLength(200)],
  });

  private readonly v = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly tipo = computed<Tipo>(() => this.v().tipo ?? 'gasto');
  protected readonly ayuda = computed(() => AYUDA[this.tipo()]);
  protected readonly origen = computed(() => this.estado.cuenta(this.v().origenId ?? ''));
  protected readonly destino = computed(() => this.estado.cuenta(this.v().destinoId ?? ''));

  /** Ingresos solo a cuentas de activo; gastos y transferencias desde cualquiera. */
  protected readonly cuentasDestino = computed(() =>
    this.tipo() === 'ingreso'
      ? this.estado.cuentasActivas().filter((c) => c.tipo === 'activo')
      : this.estado.cuentasActivas(),
  );

  /** Moneda del monto principal: la de la cuenta que lo define. */
  protected readonly moneda = computed(() =>
    (this.tipo() === 'ingreso' ? this.destino() : this.origen())?.moneda ?? 'CRC',
  );

  protected readonly cambioDeMoneda = computed(
    () => this.tipo() === 'transferencia' && !!this.origen() && !!this.destino()
      && this.origen()!.moneda !== this.destino()!.moneda,
  );

  protected readonly valido = computed(() => {
    const v = this.v();
    const monto = v.monto ?? null;
    if (monto === null || monto <= 0 || !v.fecha) return false;
    switch (this.tipo()) {
      case 'ingreso': return Boolean(v.destinoId && v.categoriaId);
      case 'gasto': return Boolean(v.origenId && v.categoriaId);
      case 'transferencia':
        return Boolean(v.origenId && v.destinoId && v.origenId !== v.destinoId)
          && (!this.cambioDeMoneda() || (v.montoDestino ?? 0) > 0);
    }
  });

  protected elegirTipo(tipo: Tipo): void {
    // La categoría depende del tipo: al cambiar de tipo se elige de nuevo
    this.form.patchValue({ tipo, montoDestino: null, categoriaId: '' });
  }

  protected async guardar(): Promise<void> {
    if (!this.valido()) return;
    const v = this.form.getRawValue();
    const comun = { monto: v.monto!, fecha: v.fecha, descripcion: v.descripcion };

    let entrada: EntradaMovimiento;
    switch (v.tipo) {
      case 'ingreso':
        entrada = { ...comun, tipo: 'ingreso', destinoId: v.destinoId, categoriaId: v.categoriaId };
        break;
      case 'gasto':
        entrada = { ...comun, tipo: 'gasto', origenId: v.origenId, categoriaId: v.categoriaId };
        break;
      case 'transferencia':
        entrada = {
          ...comun, tipo: 'transferencia', origenId: v.origenId, destinoId: v.destinoId,
          ...(this.cambioDeMoneda() && v.montoDestino !== null && { montoDestino: v.montoDestino }),
        };
        break;
    }

    const ok = await this.estado.ejecutar(() => this.estado.app.registrarMovimiento(entrada), 'Movimiento registrado');
    if (ok) {
      // Se conservan tipo, cuentas y fecha para registrar varios seguidos
      this.form.patchValue({ monto: null, montoDestino: null, descripcion: '' });
    }
  }
}
