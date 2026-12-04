import { DestroyRef, inject, Injectable, signal } from '@angular/core';

/** Punto de quiebre único entre la vista de celular y la de escritorio. */
export const ANCHO_ESCRITORIO = 900;

@Injectable({ providedIn: 'root' })
export class PantallaService {
  readonly esEscritorio = signal(false);

  constructor() {
    if (typeof window === 'undefined') return;
    const consulta = window.matchMedia(`(min-width: ${ANCHO_ESCRITORIO}px)`);
    this.esEscritorio.set(consulta.matches);
    const escuchar = (e: MediaQueryListEvent) => this.esEscritorio.set(e.matches);
    consulta.addEventListener('change', escuchar);
    inject(DestroyRef).onDestroy(() => consulta.removeEventListener('change', escuchar));
  }
}
