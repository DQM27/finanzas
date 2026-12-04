import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import type { Usuario } from '../../application/autenticacion';
import type { Cuenta } from '../../domain/cuenta';
import { ErrorDominio } from '../../domain/errores';
import type { Movimiento } from '../../domain/movimiento';
import type { ResumenMoneda, SaldoCuenta } from '../../domain/saldo';
import { AUTENTICACION, CASOS_DE_USO } from './tokens';

/**
 * Estado de la UI con signals. Única puerta de las pantallas hacia los casos
 * de uso. Los datos del dominio son inmutables: se reemplazan completos.
 */
@Injectable({ providedIn: 'root' })
export class EstadoService {
  readonly app = inject(CASOS_DE_USO);
  readonly auth = inject(AUTENTICACION);

  /** undefined = todavía se está leyendo la sesión. */
  readonly usuario = signal<Usuario | null | undefined>(undefined);
  readonly saldos = signal<SaldoCuenta[]>([]);
  readonly resumen = signal<ResumenMoneda[]>([]);
  readonly movimientos = signal<Movimiento[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly cuentas = computed(() => this.saldos().map((s) => s.cuenta));
  readonly cuentasActivas = computed(() => this.cuentas().filter((c) => !c.archivada));

  constructor() {
    const dejarDeEscuchar = this.auth.alCambiar((usuario) => {
      const cambio = usuario?.id !== this.usuario()?.id;
      this.usuario.set(usuario);
      if (usuario && cambio) void this.refrescar();
      if (!usuario) this.limpiar();
    });
    inject(DestroyRef).onDestroy(dejarDeEscuchar);
  }

  cuenta(id: string): Cuenta | undefined {
    return this.cuentas().find((c) => c.id === id);
  }

  async iniciar(): Promise<void> {
    try {
      const usuario = await this.auth.usuarioActual();
      this.usuario.set(usuario);
      if (usuario) await this.refrescar();
    } catch (e) {
      this.usuario.set(null);
      this.error.set(mensajeDe(e));
    }
  }

  async refrescar(): Promise<void> {
    this.cargando.set(true);
    try {
      const [estado, movimientos] = await Promise.all([
        this.app.estadoFinanciero(),
        this.app.listarMovimientos(),
      ]);
      this.saldos.set(estado.saldos);
      this.resumen.set(estado.resumen);
      this.movimientos.set(movimientos);
      this.error.set(null);
    } catch (e) {
      this.error.set(mensajeDe(e));
    } finally {
      this.cargando.set(false);
    }
  }

  /** Ejecuta una acción, refresca y avisa. Devuelve true si salió bien. */
  async ejecutar(accion: () => Promise<unknown>, exito: string): Promise<boolean> {
    this.error.set(null);
    try {
      await accion();
      await this.refrescar();
      this.notificar(exito);
      return true;
    } catch (e) {
      this.error.set(mensajeDe(e));
      return false;
    }
  }

  notificar(texto: string): void {
    this.aviso.set(texto);
    setTimeout(() => {
      if (this.aviso() === texto) this.aviso.set(null);
    }, 2500);
  }

  private limpiar(): void {
    this.saldos.set([]);
    this.resumen.set([]);
    this.movimientos.set([]);
  }
}

function mensajeDe(e: unknown): string {
  if (e instanceof ErrorDominio) return e.message;
  console.error(e);
  return 'Algo falló al comunicarse con el servidor. Revisa tu conexión e intenta de nuevo.';
}
