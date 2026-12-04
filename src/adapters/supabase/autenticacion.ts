import type { User } from '@supabase/supabase-js';
import type { Autenticacion, Usuario } from '../../application/autenticacion';
import { ErrorInfraestructura } from '../../domain/errores';
import type { ClienteSupabase } from './index';

function aUsuario(u: User | null | undefined): Usuario | null {
  if (!u) return null;
  const meta = u.user_metadata as { full_name?: string; name?: string } | undefined;
  return { id: u.id, correo: u.email ?? '', nombre: meta?.full_name ?? meta?.name ?? null };
}

export function autenticacionSupabase(db: ClienteSupabase): Autenticacion {
  return {
    async usuarioActual() {
      const { data, error } = await db.auth.getSession();
      if (error) throw new ErrorInfraestructura('No se pudo leer la sesión', { cause: error });
      return aUsuario(data.session?.user);
    },

    async entrarConGoogle() {
      const { error } = await db.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw new ErrorInfraestructura('No se pudo iniciar sesión con Google', { cause: error });
    },

    async salir() {
      const { error } = await db.auth.signOut();
      if (error) throw new ErrorInfraestructura('No se pudo cerrar la sesión', { cause: error });
    },

    alCambiar(escuchar) {
      const { data } = db.auth.onAuthStateChange((_evento, sesion) => escuchar(aUsuario(sesion?.user)));
      return () => data.subscription.unsubscribe();
    },
  };
}
