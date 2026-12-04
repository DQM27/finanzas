import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Aviso } from './compartido/aviso';
import { EstadoService } from './core/estado.service';

interface Enlace {
  ruta: string;
  texto: string;
  destacado?: boolean;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Aviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly estado = inject(EstadoService);

  protected readonly enlaces: Enlace[] = [
    { ruta: '/', texto: 'Inicio' },
    { ruta: '/movimientos', texto: 'Movimientos' },
    { ruta: '/registrar', texto: 'Registrar', destacado: true },
    { ruta: '/cuentas', texto: 'Cuentas' },
  ];

  protected salir(): void {
    if (confirm('¿Cerrar sesión?')) void this.estado.auth.salir();
  }
}
