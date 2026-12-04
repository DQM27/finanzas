import { type CodigoError, ErrorDominio, ErrorInfraestructura } from '../../domain/errores';

/** Forma mínima de un error de PostgREST (evita acoplarse a la clase concreta). */
interface ErrorPostgrest {
  code?: string;
  message: string;
  details?: string | null;
  hint?: string | null;
}

const CODIGOS_DOMINIO = new Set<CodigoError>([
  'MONTO_INVALIDO', 'MONEDA_DISTINTA', 'FECHA_INVALIDA', 'NOMBRE_INVALIDO', 'ACREEDOR_INVALIDO',
  'DESCRIPCION_INVALIDA', 'CUENTA_NO_ENCONTRADA', 'CUENTA_ARCHIVADA', 'CUENTA_CON_HISTORIA',
  'INGRESO_A_DEUDA', 'MISMA_CUENTA', 'FALTA_MONTO_DESTINO', 'MONTO_DESTINO_INCOHERENTE',
  'ANTES_DE_APERTURA', 'NOMBRE_DUPLICADO', 'CATEGORIA_REQUERIDA', 'CATEGORIA_NO_ENCONTRADA',
  'CATEGORIA_INCOHERENTE', 'CATEGORIA_ARCHIVADA', 'NATURALEZA_REQUERIDA', 'GRUPO_CON_CATEGORIAS',
  'PERIODO_INVALIDO', 'PERIODO_NO_ENCONTRADO', 'INGRESO_ESPERADO_NO_ENCONTRADO',
]);

/** Restricciones CHECK de la base → código del dominio. */
const POR_RESTRICCION: Record<string, [CodigoError, string]> = {
  cuentas_nombre_valido: ['NOMBRE_INVALIDO', 'El nombre debe tener entre 1 y 60 caracteres'],
  cuentas_acreedor_segun_tipo: ['ACREEDOR_INVALIDO', 'Las deudas llevan acreedor y los activos no'],
  cuentas_saldo_apertura_no_negativo: ['MONTO_INVALIDO', 'El saldo de apertura no puede ser negativo'],
  cuentas_nombre_unico: ['NOMBRE_DUPLICADO', 'Ya existe una cuenta con ese nombre'],
  movimientos_monto_positivo: ['MONTO_INVALIDO', 'El monto debe ser mayor que cero'],
  movimientos_monto_destino_positivo: ['MONTO_INVALIDO', 'El monto recibido debe ser mayor que cero'],
  movimientos_descripcion_valida: ['DESCRIPCION_INVALIDA', 'La descripción admite hasta 200 caracteres'],
  movimientos_cuentas_segun_tipo: ['MISMA_CUENTA', 'Las cuentas no corresponden al tipo de movimiento'],
  movimientos_categoria_segun_tipo: ['CATEGORIA_REQUERIDA', 'Ingresos y gastos llevan categoría; transferencias no'],
  grupos_nombre_valido: ['NOMBRE_INVALIDO', 'El nombre del grupo debe tener entre 1 y 40 caracteres'],
  grupos_nombre_unico: ['NOMBRE_DUPLICADO', 'Ya existe un grupo con ese nombre'],
  categorias_nombre_valido: ['NOMBRE_INVALIDO', 'El nombre de la categoría debe tener entre 1 y 40 caracteres'],
  categorias_nombre_unico: ['NOMBRE_DUPLICADO', 'Ya existe una categoría con ese nombre en el grupo'],
  periodos_fechas_ordenadas: ['PERIODO_INVALIDO', 'Las fechas deben ir en orden: corte ≤ fin ≤ reportar ≤ pago'],
  periodos_unico: ['PERIODO_INVALIDO', 'Ya existe ese periodo'],
  periodos_pago_unico: ['PERIODO_INVALIDO', 'Ya hay otro periodo con esa fecha de pago'],
  fijos_nombre_valido: ['NOMBRE_INVALIDO', 'El nombre debe tener entre 1 y 60 caracteres'],
  fijos_monto_positivo: ['MONTO_INVALIDO', 'El monto debe ser mayor que cero'],
  puntuales_nombre_valido: ['NOMBRE_INVALIDO', 'El nombre debe tener entre 1 y 60 caracteres'],
  puntuales_monto_positivo: ['MONTO_INVALIDO', 'El monto debe ser mayor que cero'],
};

/**
 * Traduce errores de Postgres al lenguaje del dominio:
 *  - P0001 con hint conocido: reglas de los triggers (mismo código que el dominio)
 *  - 23505 / 23514: restricciones únicas y CHECK
 *  - 23503: llave foránea (cuenta inexistente, o borrar una cuenta con historia)
 *  - el resto: falla de infraestructura
 */
export function traducirError(error: ErrorPostgrest, operacion: string): Error {
  if (error.code === 'P0001' && error.hint && CODIGOS_DOMINIO.has(error.hint as CodigoError)) {
    return new ErrorDominio(error.hint as CodigoError, error.message);
  }

  if (error.code === '23505' || error.code === '23514') {
    const restriccion = Object.keys(POR_RESTRICCION).find((r) => error.message.includes(r));
    if (restriccion) {
      const [codigo, mensaje] = POR_RESTRICCION[restriccion]!;
      return new ErrorDominio(codigo, mensaje);
    }
  }

  if (error.code === '23503') {
    return error.message.includes('cuentas') && operacion.startsWith('eliminar cuenta')
      ? new ErrorDominio('CUENTA_CON_HISTORIA', 'La cuenta tiene movimientos; archívala en lugar de borrarla')
      : new ErrorDominio('CUENTA_NO_ENCONTRADA', 'La cuenta no existe');
  }

  return new ErrorInfraestructura(`No se pudo ${operacion}: ${error.message}`, { cause: error });
}
