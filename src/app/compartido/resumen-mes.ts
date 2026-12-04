import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ResumenPeriodo } from '../../domain/resumen';
import { Monto } from './monto';

/**
 * Resumen del mes de una moneda: entradas, salidas, gasto por grupo con
 * barras proporcionales y la división necesidad / gusto.
 */
@Component({
  selector: 'app-resumen-mes',
  imports: [Monto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let r = resumen();
    <dl class="totales">
      <div><dt>Entró</dt><dd><app-monto [dinero]="r.ingresos" tono="positivo" [fuerte]="true" /></dd></div>
      <div><dt>Gasté</dt><dd><app-monto [dinero]="r.gastos" [fuerte]="true" /></dd></div>
    </dl>

    @if (r.gastos.centimos > 0) {
      <div class="naturaleza" [attr.aria-label]="'Necesidad ' + pctNecesidad() + '%, gusto ' + (100 - pctNecesidad()) + '%'">
        <div class="barra-doble">
          <span class="necesidad" [style.width.%]="pctNecesidad()"></span>
          <span class="gusto" [style.width.%]="100 - pctNecesidad()"></span>
        </div>
        <div class="leyenda">
          <span><i class="punto necesidad"></i>Necesidad {{ pctNecesidad() }}% · <app-monto [dinero]="r.porNaturaleza.necesidad" tamano="pequeno" /></span>
          <span><i class="punto gusto"></i>Gusto {{ 100 - pctNecesidad() }}% · <app-monto [dinero]="r.porNaturaleza.gusto" tamano="pequeno" /></span>
        </div>
      </div>

      <ul class="grupos">
        @for (g of r.porGrupo; track g.grupo.id) {
          <li>
            <div class="fila">
              <span>{{ g.grupo.nombre }}</span>
              <span class="derecha"><app-monto [dinero]="g.monto" [fuerte]="true" /> <small>{{ g.porcentaje }}%</small></span>
            </div>
            <div class="barra"><span [style.width.%]="g.porcentaje"></span></div>
          </li>
        }
      </ul>
    } @else {
      <p class="tenue">Todavía no hay gastos este mes.</p>
    }
  `,
  styles: `
    .totales { margin: 0 0 0.9rem; display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .totales div { display: flex; flex-direction: column; gap: 0.15rem; }
    dt { color: var(--texto-tenue); text-transform: uppercase; font-size: 0.68rem; letter-spacing: 0.1em; font-weight: 600; }
    dd { margin: 0; font-size: 1.15rem; }

    .naturaleza { margin-bottom: 0.9rem; padding-bottom: 0.9rem; border-bottom: 2px solid var(--borde-fuerte); }
    .barra-doble { display: flex; height: 8px; border-radius: 4px; overflow: hidden; background: var(--superficie-2); }
    .barra-doble .necesidad { background: var(--acento); }
    .barra-doble .gusto { background: var(--advertencia); }
    .leyenda { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.3rem 1rem; margin-top: 0.45rem; font-size: 0.8rem; color: var(--texto-tenue); }
    .punto { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 0.35rem; }
    .punto.necesidad { background: var(--acento); }
    .punto.gusto { background: var(--advertencia); }

    .grupos { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
    .fila { display: flex; justify-content: space-between; align-items: baseline; gap: 0.75rem; font-size: 0.9rem; }
    .derecha small { color: var(--texto-tenue); margin-left: 0.3rem; font-size: 0.75rem; }
    .barra { height: 5px; margin-top: 0.3rem; border-radius: 3px; background: var(--superficie-2); overflow: hidden; }
    .barra span { display: block; height: 100%; background: var(--texto-tenue); border-radius: 3px; }
    .tenue { color: var(--texto-tenue); margin: 0; }
  `,
})
export class ResumenMes {
  readonly resumen = input.required<ResumenPeriodo>();

  protected readonly pctNecesidad = computed(() => {
    const r = this.resumen();
    return r.gastos.centimos ? Math.round((r.porNaturaleza.necesidad.centimos / r.gastos.centimos) * 100) : 0;
  });
}
