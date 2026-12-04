import type { Autenticacion, Usuario } from '../../application/autenticacion';

/** Sesión simulada para desarrollar sin Supabase. */
export function autenticacionMemoria(iniciada = true): Autenticacion {
  const demo: Usuario = { id: 'demo', correo: 'demo@local', nombre: 'Modo demo' };
  let actual: Usuario | null = iniciada ? demo : null;
  const oyentes = new Set<(u: Usuario | null) => void>();
  const avisar = () => oyentes.forEach((o) => o(actual));

  return {
    usuarioActual: async () => actual,
    entrarConGoogle: async () => {
      actual = demo;
      avisar();
    },
    salir: async () => {
      actual = null;
      avisar();
    },
    alCambiar(escuchar) {
      oyentes.add(escuchar);
      return () => oyentes.delete(escuchar);
    },
  };
}
