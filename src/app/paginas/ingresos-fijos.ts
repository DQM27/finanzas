import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { Boton } from '../compartido/boton';
import { FormIngresoEsperado, type ValorIngresoEsperado } from '../compartido/form-ingreso-esperado';
import { Monto } from '../compartido/monto';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

const QUINCENA_TEXTO = { ambas: 'Las dos quincenas', 1: 'Solo Q1 (mitad de mes)', 2: 'Solo Q2 (fin de mes)' } as const;

@Component({
  selector: 'app-ingresos-fijos',
  imports: [Boton, FormIngresoEsperado, Monto, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-tarjeta titulo="Ingresos fijos">
      <button tarjetaAcciones appBoton [variante]="agregando() ? 'secundario' : 'primario'" (click)="agregando.set(!agregando())">
        {{ agregando() ? 'Cancelar' : '+ Agregar' }}
      </button>
      <p class="explicacion">
        Lo que esperas recibir cada quincena: salario neto, aportes de la familia. Es un plan;
        en cada quincena se compara con lo que de verdad registras.
      </p>
      @if (agregando()) {
        <div class="form">
          <app-form-ingreso-esperado prefijo="fijo" [conQuincena]="true" textoBoton="Guardar ingreso fijo" (guardar)="crear($event)" />
        </div>
      }
      <ul>
        @for (i of activos(); track i.id) {
          <li>
            <div class="info">
              <span>{{ i.nombre }}</span>
              <small>{{ textoQuincena(i.quincena) }} · {{ nombreCategoria(i.categoriaId) }} · {{ nombreCuenta(i.cuentaId) }}</small>
            </div>
            <app-monto [dinero]="i.monto" [fuerte]="true" />
            <button appBoton variante="fantasma" (click)="desactivar(i.id, i.nombre)">Quitar</button>
          </li>
        } @empty {
          <li class="tenue">Todavía no hay ingresos fijos.</li>
        }
      </ul>
      @if (inactivos().length) {
        <p class="historial">Ya no se esperan: {{ nombresInactivos() }}</p>
      }
    </app-tarjeta>
  `,
  styles: `
    :host { display: block; max-width: 640px; }
    .explicacion { margin: 0 0 0.9rem; color: var(--texto-tenue); font-size: 0.85rem; line-height: 1.45; }
    .form { margin-bottom: 0.9rem; padding-bottom: 0.9rem; border-bottom: 2px solid var(--borde-fuerte); }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0; border-bottom: 1px solid var(--borde); }
    .info { flex: 1; min-width: 0; }
    .info small { display: block; color: var(--texto-tenue); font-size: 0.75rem; margin-top: 0.1rem; }
    .historial { margin: 0.8rem 0 0; color: var(--texto-tenue); font-size: 0.78rem; }
    .tenue { color: var(--texto-tenue); }
  `,
})
export class IngresosFijos {
  protected readonly estado = inject(EstadoService);
  protected readonly agregando = signal(false);
  private readonly form = viewChild(FormIngresoEsperado);

  protected readonly activos = computed(() => this.estado.ingresosFijos().filter((i) => i.activo));
  protected readonly inactivos = computed(() => this.estado.ingresosFijos().filter((i) => !i.activo));
  protected readonly nombresInactivos = computed(() => this.inactivos().map((i) => i.nombre).join(', '));

  protected textoQuincena(q: 1 | 2 | null): string {
    return QUINCENA_TEXTO[q ?? 'ambas'];
  }

  protected nombreCategoria(id: string): string {
    return this.estado.categoriaPorId().get(id)?.nombre ?? '';
  }

  protected nombreCuenta(id: string): string {
    return this.estado.cuenta(id)?.nombre ?? '';
  }

  protected async crear(v: ValorIngresoEsperado): Promise<void> {
    const ok = await this.estado.ejecutar(
      () => this.estado.app.crearIngresoFijo(v),
      `${v.nombre.trim()} guardado`,
    );
    if (ok) {
      this.form()?.reiniciar();
      this.agregando.set(false);
    }
  }

  protected async desactivar(id: string, nombre: string): Promise<void> {
    if (!confirm(`¿Dejar de esperar ${nombre} desde ahora? Las quincenas pasadas no cambian.`)) return;
    await this.estado.ejecutar(() => this.estado.app.desactivarIngresoFijo(id), `${nombre} ya no se espera`);
  }
}
