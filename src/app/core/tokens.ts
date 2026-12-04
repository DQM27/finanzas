import { InjectionToken } from '@angular/core';
import type { Autenticacion } from '../../application/autenticacion';
import type { CasosDeUso } from '../../application/casos-de-uso';
import type { Dependencias } from '../../application/puertos';

/**
 * Los puertos del hexágono como tokens de inyección de Angular.
 * Las pantallas piden CASOS_DE_USO o AUTENTICACION; nunca saben si
 * detrás hay Supabase, memoria o, mañana, un backend en Rust.
 */
export const DEPENDENCIAS = new InjectionToken<Dependencias>('Dependencias del núcleo');
export const AUTENTICACION = new InjectionToken<Autenticacion>('Autenticación');
export const CASOS_DE_USO = new InjectionToken<CasosDeUso>('Casos de uso');
