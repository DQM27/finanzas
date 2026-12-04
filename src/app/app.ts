import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Aviso } from './compartido/aviso';
import { Icono, type NombreIcono } from './compartido/icono';
import { EstadoService } from './core/estado.service';

interface Enlace {
  ruta: string;
  texto: string;
  icono: NombreIcono;
  destacado?: boolean;
}

const CLAVE_COLAPSADO = 'finanzas.menuColapsado';

/** Preferencia visual por navegador; si el almacenamiento falla, no pasa nada. */
function leerColapsado(): boolean {
  try {
    return localStorage.getItem(CLAVE_COLAPSADO) === '1';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Aviso, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly estado = inject(EstadoService);
  protected readonly colapsado = signal(leerColapsado());
  protected readonly marca = 'FINANZAS'.split('');

  /** Escritorio: todo a la vista en la barra lateral. */
  protected readonly enlaces: Enlace[] = [
    { ruta: '/', texto: 'Inicio', icono: 'inicio' },
    { ruta: '/quincena', texto: 'Quincena', icono: 'quincena' },
    { ruta: '/movimientos', texto: 'Movimientos', icono: 'movimientos' },
    { ruta: '/registrar', texto: 'Registrar', icono: 'registrar' },
    { ruta: '/cuentas', texto: 'Cuentas', icono: 'cuentas' },
    { ruta: '/categorias', texto: 'Categorías', icono: 'categorias' },
    { ruta: '/ingresos-fijos', texto: 'Ingresos fijos', icono: 'fijos' },
    { ruta: '/calendario', texto: 'Calendario', icono: 'calendario' },
  ];

  /** Celular: lo de todos los días; el resto vive en "Más". */
  protected readonly enlacesInferiores: Enlace[] = [
    { ruta: '/', texto: 'Inicio', icono: 'inicio' },
    { ruta: '/quincena', texto: 'Quincena', icono: 'quincena' },
    { ruta: '/registrar', texto: 'Registrar', icono: 'registrar', destacado: true },
    { ruta: '/movimientos', texto: 'Movimientos', icono: 'movimientos' },
    { ruta: '/mas', texto: 'Más', icono: 'mas' },
  ];

  protected alternarMenu(): void {
    this.colapsado.update((c) => !c);
    try {
      localStorage.setItem(CLAVE_COLAPSADO, this.colapsado() ? '1' : '0');
    } catch {
      /* sin almacenamiento: la preferencia dura hasta recargar */
    }
  }

  protected salir(): void {
    if (confirm('¿Cerrar sesión?')) void this.estado.auth.salir();
  }
}
