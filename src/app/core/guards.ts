import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { type CanActivateFn, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { EstadoService } from './estado.service';

/** Espera a conocer la sesión y decide. */
function segunSesion(conSesion: boolean): CanActivateFn {
  return () => {
    const estado = inject(EstadoService);
    const router = inject(Router);
    return toObservable(estado.usuario).pipe(
      filter((u) => u !== undefined),
      take(1),
      map((u) => (Boolean(u) === conSesion ? true : router.parseUrl(conSesion ? '/entrar' : '/'))),
    );
  };
}

export const conSesion = segunSesion(true);
export const sinSesion = segunSesion(false);
