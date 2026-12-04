/**
 * Errores del dominio. Cada uno tiene un código estable para que la UI
 * pueda reaccionar sin depender del texto, y un mensaje listo para mostrar.
 *
 * Los mismos códigos usa la base de datos en el `hint` de sus excepciones,
 * así el adaptador de Supabase puede traducirlos 1 a 1.
 */
export type CodigoError =
  | 'MONTO_INVALIDO'
  | 'MONEDA_DISTINTA'
  | 'FECHA_INVALIDA'
  | 'NOMBRE_INVALIDO'
  | 'ACREEDOR_INVALIDO'
  | 'DESCRIPCION_INVALIDA'
  | 'CUENTA_NO_ENCONTRADA'
  | 'CUENTA_ARCHIVADA'
  | 'CUENTA_CON_HISTORIA'
  | 'INGRESO_A_DEUDA'
  | 'MISMA_CUENTA'
  | 'FALTA_MONTO_DESTINO'
  | 'MONTO_DESTINO_INCOHERENTE'
  | 'ANTES_DE_APERTURA'
  | 'NOMBRE_DUPLICADO'
  | 'CATEGORIA_REQUERIDA'
  | 'CATEGORIA_NO_ENCONTRADA'
  | 'CATEGORIA_INCOHERENTE'
  | 'CATEGORIA_ARCHIVADA'
  | 'NATURALEZA_REQUERIDA'
  | 'GRUPO_CON_CATEGORIAS'
  | 'PERIODO_INVALIDO'
  | 'PERIODO_NO_ENCONTRADO'
  | 'INGRESO_ESPERADO_NO_ENCONTRADO';

export class ErrorDominio extends Error {
  override readonly name = 'ErrorDominio';

  constructor(
    readonly codigo: CodigoError,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/** Falla de infraestructura (red, sesión, base de datos caída). */
export class ErrorInfraestructura extends Error {
  override readonly name = 'ErrorInfraestructura';

  constructor(mensaje: string, options?: { cause?: unknown }) {
    super(mensaje, options);
  }
}
