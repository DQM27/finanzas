import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Aviso } from '../compartido/aviso';
import { Boton } from '../compartido/boton';
import { EstadoService } from '../core/estado.service';

@Component({
  selector: 'app-entrar',
  imports: [Aviso, Boton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <div class="marca">
        <img src="icons/icono.svg" alt="" width="64" height="64" />
        <h1>Finanzas</h1>
        <p>Control de finanzas personales</p>
      </div>
      <div class="acciones">
        @if (error(); as e) { <app-aviso tipo="error" [mensaje]="e" /> }
        <button appBoton [ancho]="true" [disabled]="enviando()" (click)="entrar()">
          {{ enviando() ? 'Conectando…' : 'Entrar con Google' }}
        </button>
      </div>
    </main>
  `,
  styles: `
    main {
      min-height: 100dvh; box-sizing: border-box;
      display: flex; flex-direction: column; justify-content: center; gap: 3rem;
      padding: 2rem 1.5rem calc(2rem + env(safe-area-inset-bottom));
      max-width: 360px; margin: 0 auto;
    }
    .marca { text-align: center; }
    h1 { margin: 1.2rem 0 0.3rem; font-size: 1rem; text-transform: uppercase; letter-spacing: 0.18em; }
    p { margin: 0; color: var(--texto-tenue); font-size: 0.85rem; }
    .acciones { display: flex; flex-direction: column; gap: 0.75rem; }
  `,
})
export class Entrar {
  private readonly estado = inject(EstadoService);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async entrar(): Promise<void> {
    this.enviando.set(true);
    this.error.set(null);
    try {
      await this.estado.auth.entrarConGoogle();
    } catch {
      this.error.set('No se pudo conectar con Google. Intenta de nuevo.');
      this.enviando.set(false);
    }
  }
}
