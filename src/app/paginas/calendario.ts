import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MESES_LARGOS } from '../compartido/formato';
import type { PeriodoPago } from '../../domain/periodo';
import { Boton } from '../compartido/boton';
import { Campo } from '../compartido/campo';
import { formatearFecha, nombrePeriodo } from '../compartido/formato';
import { PantallaService } from '../compartido/pantalla.service';
import { type Columna, type Fila, TablaFinanciera } from '../compartido/tabla-financiera';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';
import { hoyEnCostaRica } from '../../domain/fecha';

@Component({
  selector: 'app-calendario',
  imports: [ReactiveFormsModule, Boton, Campo, TablaFinanciera, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-tarjeta titulo="Calendario de pagos">
      <button tarjetaAcciones appBoton [variante]="agregando() ? 'secundario' : 'primario'" (click)="alternarAgregar()">
        {{ agregando() ? 'Cancelar' : '+ Periodo' }}
      </button>
      <p class="explicacion">
        Cortes y fechas de pago de planilla. Los <strong>estimados</strong> se cambian por la fecha oficial cuando salga.
      </p>

      @if (agregando()) {
        <form class="form" [formGroup]="formNuevo" (ngSubmit)="agregar()">
          <h3>Nuevo periodo</h3>
          <div class="fechas tres">
            <app-campo etiqueta="Año" para="n-anio"><input id="n-anio" type="number" inputmode="numeric" formControlName="anio" /></app-campo>
            <app-campo etiqueta="Mes" para="n-mes">
              <select id="n-mes" formControlName="mes">
                @for (m of meses; track $index) { <option [ngValue]="$index + 1">{{ m }}</option> }
              </select>
            </app-campo>
            <app-campo etiqueta="Quincena" para="n-q">
              <select id="n-q" formControlName="quincena"><option [ngValue]="1">Q1</option><option [ngValue]="2">Q2</option></select>
            </app-campo>
          </div>
          <div class="fechas">
            <app-campo etiqueta="Inicio del corte" para="n-ini"><input id="n-ini" type="date" formControlName="inicioCorte" /></app-campo>
            <app-campo etiqueta="Fin del corte" para="n-fin"><input id="n-fin" type="date" formControlName="finCorte" /></app-campo>
            <app-campo etiqueta="Reportar antes de" para="n-rep"><input id="n-rep" type="date" formControlName="reportarAntes" /></app-campo>
            <app-campo etiqueta="Fecha de pago" para="n-pago"><input id="n-pago" type="date" formControlName="fechaPago" /></app-campo>
          </div>
          <label class="oficial"><input type="checkbox" formControlName="oficial" /> Es la fecha oficial</label>
          <div class="botones"><button appBoton type="submit">Agregar periodo</button></div>
        </form>
      }

      @if (editando(); as p) {
        <form class="form" [formGroup]="form" (ngSubmit)="guardar(p)">
          <h3>Editar {{ nombrePeriodo(p) }}</h3>
          <div class="fechas">
            <app-campo etiqueta="Inicio del corte" para="c-ini"><input id="c-ini" type="date" formControlName="inicioCorte" /></app-campo>
            <app-campo etiqueta="Fin del corte" para="c-fin"><input id="c-fin" type="date" formControlName="finCorte" /></app-campo>
            <app-campo etiqueta="Reportar antes de" para="c-rep"><input id="c-rep" type="date" formControlName="reportarAntes" /></app-campo>
            <app-campo etiqueta="Fecha de pago" para="c-pago"><input id="c-pago" type="date" formControlName="fechaPago" /></app-campo>
          </div>
          <label class="oficial"><input type="checkbox" formControlName="oficial" /> Es la fecha oficial</label>
          <div class="botones">
            <button appBoton type="submit">Guardar</button>
            <button appBoton type="button" variante="secundario" (click)="editando.set(null)">Cancelar</button>
          </div>
        </form>
      }

      @if (pantalla.esEscritorio()) {
        <app-tabla-financiera [columnas]="columnas" [filas]="filas()" agruparPor="anio" [acciones]="acciones"
                              vacio="El calendario está vacío" />
      } @else {
        @for (g of porAnio(); track g.anio) {
          <h3 class="anio">{{ g.anio }}</h3>
          <ul>
            @for (p of g.periodos; track p.id) {
              <li [class.actual]="p.id === actualId()">
                <div class="info">
                  <span>{{ nombrePeriodo(p) }}</span>
                  <small>Corte {{ f(p.inicioCorte) }}–{{ f(p.finCorte) }} · reportar {{ f(p.reportarAntes) }}</small>
                </div>
                <div class="pago">
                  <strong>{{ f(p.fechaPago) }}</strong>
                  <small [class.estimado]="!p.oficial">{{ p.oficial ? 'Oficial' : 'Estimado' }}</small>
                </div>
                <button appBoton variante="fantasma" (click)="editar(p)">Editar</button>
              </li>
            }
          </ul>
        }
      }
    </app-tarjeta>
  `,
  styles: `
    .explicacion { margin: 0 0 0.9rem; color: var(--texto-tenue); font-size: 0.85rem; line-height: 1.45; }
    .form { display: grid; gap: 0.8rem; margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 2px solid var(--borde-fuerte); }
    .form h3 { margin: 0; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.08em; }
    .fechas { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .fechas.tres { grid-template-columns: 1fr 1.4fr 1fr; }
    @media (min-width: 900px) { .form { max-width: 560px; } }
    .oficial { display: flex; gap: 0.4rem; align-items: center; font-size: 0.85rem; color: var(--texto-tenue); }
    .oficial input { accent-color: var(--acento); }
    .botones { display: flex; gap: 0.5rem; }
    .anio { margin: 0.9rem 0 0.2rem; padding-bottom: 0.35rem; border-bottom: 2px solid var(--borde-fuerte);
      font-size: 0.72rem; letter-spacing: 0.1em; color: var(--texto-tenue); }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 0.5rem; padding: 0.55rem 0; border-bottom: 1px solid var(--borde); }
    li.actual { box-shadow: inset 3px 0 0 var(--acento); padding-left: 0.6rem; }
    .info { flex: 1; min-width: 0; }
    .info small, .pago small { display: block; color: var(--texto-tenue); font-size: 0.74rem; }
    .pago { text-align: right; }
    .pago small { color: var(--acento); }
    .pago small.estimado { color: var(--advertencia); }
  `,
})
export class Calendario {
  protected readonly estado = inject(EstadoService);
  protected readonly pantalla = inject(PantallaService);
  protected readonly f = formatearFecha;
  protected readonly nombrePeriodo = nombrePeriodo;
  protected readonly editando = signal<PeriodoPago | null>(null);
  protected readonly agregando = signal(false);
  protected readonly meses = MESES_LARGOS;

  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly form = this.fb.group({
    inicioCorte: [''], finCorte: [''], reportarAntes: [''], fechaPago: [''], oficial: [false],
  });
  protected readonly formNuevo = this.fb.group({
    anio: [2027], mes: [1], quincena: [1], inicioCorte: [''], finCorte: [''], reportarAntes: [''], fechaPago: [''],
    oficial: [false],
  });

  /** Propone el periodo que sigue al último del calendario. */
  protected alternarAgregar(): void {
    this.agregando.update((a) => !a);
    this.editando.set(null);
    const ultimo = this.estado.calendario().at(-1);
    if (!ultimo) return;
    const siguienteQ2 = ultimo.quincena === 1;
    const mes = siguienteQ2 ? ultimo.mes : (ultimo.mes % 12) + 1;
    const anio = !siguienteQ2 && ultimo.mes === 12 ? ultimo.anio + 1 : ultimo.anio;
    this.formNuevo.reset({ anio, mes, quincena: siguienteQ2 ? 2 : 1, inicioCorte: '', finCorte: '', reportarAntes: '',
      fechaPago: '', oficial: false });
  }

  protected async agregar(): Promise<void> {
    const ok = await this.estado.ejecutar(
      () => this.estado.app.agregarPeriodo(this.formNuevo.getRawValue()),
      'Periodo agregado',
    );
    if (ok) this.agregando.set(false);
  }

  /** El periodo cuyo pago es el último en o antes de hoy. */
  protected readonly actualId = computed(() => {
    const hoy = hoyEnCostaRica();
    return this.estado.calendario().filter((p) => p.fechaPago <= hoy).at(-1)?.id ?? null;
  });

  protected readonly porAnio = computed(() => {
    const grupos = new Map<number, PeriodoPago[]>();
    for (const p of this.estado.calendario()) grupos.set(p.anio, [...(grupos.get(p.anio) ?? []), p]);
    return [...grupos].map(([anio, periodos]) => ({ anio, periodos }));
  });

  protected readonly columnas: Columna[] = [
    { campo: 'periodo', titulo: 'Periodo', prioridad: 0 },
    { campo: 'corte', titulo: 'Corte', prioridad: 2 },
    { campo: 'reportar', titulo: 'Reportar antes de', tipo: 'fecha', prioridad: 2 },
    { campo: 'pago', titulo: 'Pago', tipo: 'fecha', prioridad: 0 },
    { campo: 'estado', titulo: 'Estado', prioridad: 1 },
  ];

  protected readonly filas = computed<Fila[]>(() =>
    this.estado.calendario().map((p) => ({
      id: p.id,
      anio: p.anio,
      periodo: nombrePeriodo(p) + (p.id === this.actualId() ? '  ← actual' : ''),
      corte: `${formatearFecha(p.inicioCorte)} – ${formatearFecha(p.finCorte)}`,
      reportar: p.reportarAntes,
      pago: p.fechaPago,
      estado: p.oficial ? 'Oficial' : 'Estimado',
    })),
  );

  protected readonly acciones = [
    { etiqueta: 'Editar', ejecutar: (fila: Fila) => {
      const p = this.estado.calendario().find((x) => x.id === fila['id']);
      if (p) this.editar(p);
    } },
  ];

  protected editar(p: PeriodoPago): void {
    this.form.setValue({ inicioCorte: p.inicioCorte, finCorte: p.finCorte, reportarAntes: p.reportarAntes,
      fechaPago: p.fechaPago, oficial: p.oficial });
    this.editando.set(p);
    this.agregando.set(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected async guardar(p: PeriodoPago): Promise<void> {
    const ok = await this.estado.ejecutar(
      () => this.estado.app.actualizarPeriodo(p.id, this.form.getRawValue()),
      `${nombrePeriodo(p)} actualizado`,
    );
    if (ok) this.editando.set(null);
  }
}
