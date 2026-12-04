/**
 * Puerto de autenticación. Separado de `Dependencias` porque no es parte
 * de las reglas financieras: decide quién entra, no qué se puede hacer
 * con el dinero (eso lo garantiza RLS en la base).
 */
export interface Usuario {
  readonly id: string;
  readonly correo: string;
  readonly nombre: string | null;
}

export interface Autenticacion {
  usuarioActual(): Promise<Usuario | null>;
  /** Redirige a Google; al volver, `alCambiar` avisa la sesión nueva. */
  entrarConGoogle(): Promise<void>;
  salir(): Promise<void>;
  /** Devuelve una función para dejar de escuchar. */
  alCambiar(escuchar: (usuario: Usuario | null) => void): () => void;
}
