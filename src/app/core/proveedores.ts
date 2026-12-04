import { type EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { autenticacionMemoria } from '../../adapters/memoria/autenticacion';
import { cargarDatosDemo } from '../../adapters/memoria/demo';
import { dependenciasEnMemoria } from '../../adapters/memoria';
import { autenticacionSupabase } from '../../adapters/supabase/autenticacion';
import { crearClienteSupabase, dependenciasSupabase } from '../../adapters/supabase';
import { crearCasosDeUso } from '../../application/casos-de-uso';
import { hoyEnCostaRica } from '../../domain/fecha';
import { environment } from '../../environments/environment';
import { EstadoService } from './estado.service';
import { AUTENTICACION, CASOS_DE_USO, DEPENDENCIAS } from './tokens';

/**
 * Raíz de composición: el único lugar que conoce los adaptadores concretos.
 * Cambiar de Supabase a otro backend es cambiar esta función.
 */
export function provideFinanzas(): EnvironmentProviders {
  const adaptadores =
    environment.modo === 'memoria'
      ? [
          { provide: DEPENDENCIAS, useFactory: () => dependenciasEnMemoria(hoyEnCostaRica()) },
          { provide: AUTENTICACION, useFactory: () => autenticacionMemoria(true) },
        ]
      : (() => {
          const cliente = crearClienteSupabase(environment.supabaseUrl, environment.supabaseClave);
          return [
            { provide: DEPENDENCIAS, useFactory: () => dependenciasSupabase(cliente) },
            { provide: AUTENTICACION, useFactory: () => autenticacionSupabase(cliente) },
          ];
        })();

  return makeEnvironmentProviders([
    ...adaptadores,
    { provide: CASOS_DE_USO, useFactory: () => crearCasosDeUso(inject(DEPENDENCIAS)) },
    provideAppInitializer(async () => {
      // inject() solo funciona antes del primer await: se resuelve todo al inicio
      const casos = inject(CASOS_DE_USO);
      const estado = inject(EstadoService);
      if (environment.modo === 'memoria') await cargarDatosDemo(casos);
      await estado.iniciar();
    }),
  ]);
}
