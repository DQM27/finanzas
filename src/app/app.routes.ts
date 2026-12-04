import type { Routes } from '@angular/router';
import { conSesion, sinSesion } from './core/guards';

/** Cada pantalla se carga solo cuando se visita (lazy loading). */
export const routes: Routes = [
  {
    path: 'entrar',
    canActivate: [sinSesion],
    title: 'Entrar · Finanzas',
    loadComponent: () => import('./paginas/entrar').then((m) => m.Entrar),
  },
  {
    path: '',
    canActivate: [conSesion],
    children: [
      { path: '', title: 'Finanzas', loadComponent: () => import('./paginas/inicio').then((m) => m.Inicio) },
      { path: 'movimientos', title: 'Movimientos · Finanzas',
        loadComponent: () => import('./paginas/movimientos').then((m) => m.Movimientos) },
      { path: 'registrar', title: 'Registrar · Finanzas',
        loadComponent: () => import('./paginas/registrar').then((m) => m.Registrar) },
      { path: 'cuentas', title: 'Cuentas · Finanzas',
        loadComponent: () => import('./paginas/cuentas').then((m) => m.Cuentas) },
      { path: 'categorias', title: 'Categorías · Finanzas',
        loadComponent: () => import('./paginas/categorias').then((m) => m.Categorias) },
      { path: 'quincena', title: 'Quincena · Finanzas',
        loadComponent: () => import('./paginas/quincena').then((m) => m.QuincenaPagina) },
      { path: 'ingresos-fijos', title: 'Ingresos fijos · Finanzas',
        loadComponent: () => import('./paginas/ingresos-fijos').then((m) => m.IngresosFijos) },
      { path: 'calendario', title: 'Calendario · Finanzas',
        loadComponent: () => import('./paginas/calendario').then((m) => m.Calendario) },
      { path: 'mas', title: 'Más · Finanzas',
        loadComponent: () => import('./paginas/mas').then((m) => m.Mas) },
    ],
  },
  { path: '**', redirectTo: '' },
];
