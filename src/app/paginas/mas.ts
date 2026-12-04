import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono, type NombreIcono } from '../compartido/icono';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

/** Menú del celular para lo que no cabe en la barra inferior. */
@Component({
  selector: 'app-mas',
  imports: [RouterLink, Icono, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-tarjeta titulo="Más">
      <nav aria-label="Más secciones">
        @for (e of enlaces; track e.ruta) {
          <a [routerLink]="e.ruta"><app-icono [nombre]="e.icono" /><span>{{ e.texto }}</span><small>{{ e.ayuda }}</small></a>
        }
        <button type="button" (click)="salir()"><app-icono nombre="salir" /><span>Salir</span><small>{{ estado.usuario()?.correo }}</small></button>
      </nav>
    </app-tarjeta>
  `,
  styles: `
    nav { display: flex; flex-direction: column; }
    a, button {
      display: grid;
      grid-template-columns: auto 1fr;
      column-gap: 0.8rem;
      align-items: center;
      padding: 0.8rem 0.2rem;
      border: none;
      border-bottom: 1px solid var(--borde);
      background: none;
      color: var(--texto);
      font: inherit;
      text-align: left;
      text-decoration: none;
      cursor: pointer;
    }
    app-icono { grid-row: span 2; color: var(--texto-tenue); }
    small { color: var(--texto-tenue); font-size: 0.76rem; }
    button { border-bottom: none; }
  `,
})
export class Mas {
  protected readonly estado = inject(EstadoService);
  protected readonly enlaces: { ruta: string; texto: string; ayuda: string; icono: NombreIcono }[] = [
    { ruta: '/cuentas', texto: 'Cuentas', ayuda: 'Tus cuentas y deudas', icono: 'cuentas' },
    { ruta: '/categorias', texto: 'Categorías', ayuda: 'Grupos de gasto e ingreso', icono: 'categorias' },
    { ruta: '/ingresos-fijos', texto: 'Ingresos fijos', ayuda: 'Lo que esperas cada quincena', icono: 'fijos' },
    { ruta: '/calendario', texto: 'Calendario', ayuda: 'Cortes y fechas de pago', icono: 'calendario' },
  ];

  protected salir(): void {
    if (confirm('¿Cerrar sesión?')) void this.estado.auth.salir();
  }
}
