import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EstadoIngreso, ResumenQuincena } from '../../domain/resumen-quincena';
import { Boton } from '../compartido/boton';
import { FormIngresoEsperado, type ValorIngresoEsperado } from '../compartido/form-ingreso-esperado';
import { formatearFecha, nombrePeriodo } from '../compartido/formato';
import { Icono } from '../compartido/icono';
import { Monto } from '../compartido/monto';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

const ESTADO_TEXTO: Record<EstadoIngreso, string> = {
  recibido: 'Recibido',
  parcial: 'Parcial',
  pendiente: 'Pendiente',
  no_planeado: 'No planeado',
};

@Component({
  selector: 'app-quincena',
  imports: [RouterLink, Boton, FormIngresoEsperado, Icono, Monto, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quincena.html',
  styleUrl: './quincena.css',
})
export class QuincenaPagina {
  protected readonly estado = inject(EstadoService);
  protected readonly f = formatearFecha;
  protected readonly nombrePeriodo = nombrePeriodo;
  protected readonly estadoTexto = ESTADO_TEXTO;

  /** null = la quincena que contiene hoy. */
  protected readonly periodoId = signal<string | null>(null);
  protected readonly resumen = signal<ResumenQuincena | null>(null);
  protected readonly cargado = signal(false);
  protected readonly agregando = signal(false);
  private readonly form = viewChild(FormIngresoEsperado);

  protected readonly puntuales = computed(() => {
    const id = this.resumen()?.quincena.periodo.id;
    return this.estado.ingresosPuntuales().filter((p) => p.periodoId === id);
  });

  constructor() {
    // Se recalcula al cambiar de quincena o cuando cambian los datos
    effect(() => {
      this.estado.version();
      const id = this.periodoId();
      untracked(() => void this.cargar(id));
    });
  }

  private async cargar(id: string | null): Promise<void> {
    try {
      this.resumen.set(await this.estado.app.resumenQuincena(id ?? undefined));
    } catch {
      this.estado.error.set('No se pudo cargar la quincena.');
    } finally {
      this.cargado.set(true);
    }
  }

  protected ir(id: string | undefined): void {
    if (id) this.periodoId.set(id);
  }

  protected nombreCategoria(id: string): string {
    return this.estado.categoriaPorId().get(id)?.nombre ?? '—';
  }

  protected nombreCuenta(id: string): string {
    return this.estado.cuenta(id)?.nombre ?? '';
  }

  protected async agregarPuntual(v: ValorIngresoEsperado): Promise<void> {
    const periodoId = this.resumen()?.quincena.periodo.id;
    if (!periodoId) return;
    const ok = await this.estado.ejecutar(
      () => this.estado.app.crearIngresoPuntual({ periodoId, nombre: v.nombre, categoriaId: v.categoriaId,
        cuentaId: v.cuentaId, monto: v.monto }),
      `${v.nombre.trim()} agregado a esta quincena`,
    );
    if (ok) {
      this.form()?.reiniciar();
      this.agregando.set(false);
    }
  }

  protected async eliminarPuntual(id: string, nombre: string): Promise<void> {
    if (!confirm(`¿Quitar ${nombre} de lo esperado en esta quincena?`)) return;
    await this.estado.ejecutar(() => this.estado.app.eliminarIngresoPuntual(id), `${nombre} quitado`);
  }
}
