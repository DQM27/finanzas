import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Boton } from '../compartido/boton';
import { Monto } from '../compartido/monto';
import { ResumenMes } from '../compartido/resumen-mes';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, Boton, Monto, ResumenMes, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (estado.saldos().length === 0 && !estado.cargando()) {
      <app-tarjeta titulo="Empecemos">
        <p class="tenue">
          Abre tus cuentas con el saldo real de hoy: el banco donde vive tu dinero y cada deuda
          con lo que debes. Desde ahí, todo lo calcula el sistema.
        </p>
        <button appBoton routerLink="/cuentas">Abrir mi primera cuenta</button>
      </app-tarjeta>
    } @else {
      <div class="resumen">
        @for (r of estado.resumen(); track r.moneda) {
          <app-tarjeta [titulo]="r.moneda === 'CRC' ? 'Colones' : 'Dólares'">
            <dl>
              <div><dt>Tengo</dt><dd><app-monto [dinero]="r.activos" tamano="grande" /></dd></div>
              <div><dt>Debo</dt><dd><app-monto [dinero]="r.deudas" tono="deuda" tamano="grande" /></dd></div>
              <div class="patrimonio"><dt>Patrimonio</dt><dd><app-monto [dinero]="r.patrimonio" [fuerte]="true" /></dd></div>
            </dl>
          </app-tarjeta>
        }
      </div>

      <div class="columnas">
        @for (r of estado.resumenMes(); track r.moneda) {
          <app-tarjeta [titulo]="'Este mes' + (r.moneda === 'USD' ? ' · dólares' : '')">
            <app-resumen-mes [resumen]="r" />
          </app-tarjeta>
        } @empty {
          <app-tarjeta titulo="Este mes"><p class="tenue">Todavía no hay movimientos este mes.</p></app-tarjeta>
        }

        <app-tarjeta titulo="Mis cuentas">
          <ul>
            @for (s of activos(); track s.cuenta.id) {
              <li><span>{{ s.cuenta.nombre }}</span><app-monto [dinero]="s.saldo" [fuerte]="true" /></li>
            } @empty {
              <li class="tenue">Sin cuentas de activo</li>
            }
          </ul>
        </app-tarjeta>

        <app-tarjeta titulo="Deudas">
          <ul>
            @for (s of deudas(); track s.cuenta.id) {
              <li>
                <span>{{ s.cuenta.nombre }}<small>{{ s.cuenta.acreedor }}</small></span>
                <app-monto [dinero]="s.saldo" tono="deuda" [fuerte]="true" />
              </li>
            } @empty {
              <li class="tenue">Sin deudas pendientes</li>
            }
          </ul>
        </app-tarjeta>
      </div>
    }
  `,
  styles: `
    .resumen, .columnas { display: grid; gap: 1rem; }
    .columnas { margin-top: 1rem; }
    @media (min-width: 900px) {
      .resumen, .columnas { gap: 0.375rem; }
      .columnas { margin-top: 0.375rem; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); align-items: start; }
      .resumen { grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
    }
    dl { margin: 0; display: grid; gap: 0.75rem; }
    dl > div { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }
    dt { color: var(--texto-tenue); text-transform: uppercase; font-size: 0.7rem; letter-spacing: 0.1em; font-weight: 600; }
    dd { margin: 0; }
    .patrimonio { border-top: 2px solid var(--borde-fuerte); padding-top: 0.75rem; }
    ul { list-style: none; margin: 0; padding: 0; }
    li {
      display: flex; justify-content: space-between; align-items: center; gap: 1rem;
      padding: 0.65rem 0; border-bottom: 1px solid var(--borde);
    }
    li:last-child { border-bottom: none; }
    small { display: block; color: var(--texto-tenue); font-size: 0.78rem; }
    .tenue { color: var(--texto-tenue); }
    p.tenue { margin: 0 0 1rem; line-height: 1.5; }
  `,
})
export class Inicio {
  protected readonly estado = inject(EstadoService);

  protected readonly activos = computed(() =>
    this.estado.saldos().filter((s) => s.cuenta.tipo === 'activo' && !s.cuenta.archivada),
  );
  protected readonly deudas = computed(() =>
    this.estado.saldos().filter((s) => s.cuenta.tipo === 'deuda' && s.saldo.centimos !== 0),
  );
}
