import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import type { Usuario } from '../../application/autenticacion';
import type { Categoria, Grupo } from '../../domain/categoria';
import type { Cuenta } from '../../domain/cuenta';
import { ErrorDominio } from '../../domain/errores';
import type { IngresoFijo, IngresoPuntual } from '../../domain/ingreso-esperado';
import type { Movimiento } from '../../domain/movimiento';
import type { PeriodoPago } from '../../domain/periodo';
import type { ResumenPeriodo } from '../../domain/resumen';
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
  readonly grupos = signal<Grupo[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly resumenMes = signal<ResumenPeriodo[]>([]);
  readonly calendario = signal<PeriodoPago[]>([]);
  readonly ingresosFijos = signal<IngresoFijo[]>([]);
  readonly ingresosPuntuales = signal<IngresoPuntual[]>([]);
  /** Sube cada vez que se refrescan los datos: las pantallas que consultan aparte lo escuchan. */
  readonly version = signal(0);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly cuentas = computed(() => this.saldos().map((s) => s.cuenta));
  readonly cuentasActivas = computed(() => this.cuentas().filter((c) => !c.archivada));
  readonly grupoPorId = computed(() => new Map(this.grupos().map((g) => [g.id, g])));
  readonly categoriaPorId = computed(() => new Map(this.categorias().map((c) => [c.id, c])));

  constructor() {
    const dejarDeEscuchar = this.auth.alCambiar((usuario) => {
      const cambio = usuario?.id !== this.usuario()?.id;
      this.usuario.set(usuario);
      if (usuario && cambio) void this.prepararYRefrescar();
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
      if (usuario) await this.prepararYRefrescar();
    } catch (e) {
      this.usuario.set(null);
      this.error.set(mensajeDe(e));
    }
  }

  private preparacion: { usuarioId: string; promesa: Promise<void> } | null = null;

  /**
   * La primera vez que entra una persona se le crea el catálogo inicial.
   * Al arrancar pueden llegar dos avisos de sesión casi juntos (lectura
   * inicial y evento de Supabase): se comparte la misma preparación.
   */
  private prepararYRefrescar(): Promise<void> {
    const usuarioId = this.usuario()?.id ?? '';
    if (this.preparacion?.usuarioId === usuarioId) return this.preparacion.promesa;
    const promesa = (async () => {
      try {
        await this.app.asegurarCatalogoInicial();
      } catch (e) {
        this.error.set(mensajeDe(e));
      }
      await this.refrescar();
    })();
    this.preparacion = { usuarioId, promesa };
    return promesa;
  }

  async refrescar(): Promise<void> {
    this.cargando.set(true);
    try {
      const [estado, movimientos, catalogo, resumenMes, calendario, plan] = await Promise.all([
        this.app.estadoFinanciero(),
        this.app.listarMovimientos(),
        this.app.catalogo(),
        this.app.resumenDelMes(),
        this.app.calendario(),
        this.app.planIngresos(),
      ]);
      this.saldos.set(estado.saldos);
      this.resumen.set(estado.resumen);
      this.movimientos.set(movimientos);
      this.grupos.set(catalogo.grupos);
      this.categorias.set(catalogo.categorias);
      this.resumenMes.set(resumenMes);
      this.calendario.set(calendario);
      this.ingresosFijos.set(plan.fijos);
      this.ingresosPuntuales.set(plan.puntuales);
      this.version.update((v) => v + 1);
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
    this.preparacion = null;
    this.saldos.set([]);
    this.resumen.set([]);
    this.movimientos.set([]);
    this.grupos.set([]);
    this.categorias.set([]);
    this.resumenMes.set([]);
    this.calendario.set([]);
    this.ingresosFijos.set([]);
    this.ingresosPuntuales.set([]);
  }
}

function mensajeDe(e: unknown): string {
  if (e instanceof ErrorDominio) return e.message;
  console.error(e);
  return 'Algo falló al comunicarse con el servidor. Revisa tu conexión e intenta de nuevo.';
}
