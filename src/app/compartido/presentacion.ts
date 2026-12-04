import type { Cuenta } from '../../domain/cuenta';
import type { Moneda } from '../../domain/dinero';
import type { Movimiento } from '../../domain/movimiento';

export const TIPO_TEXTO: Record<Movimiento['tipo'], string> = {
  ingreso: 'Ingreso',
  gasto: 'Gasto',
  transferencia: 'Transferencia',
};

/** Fila plana para tablas y listas: una sola definición para móvil y escritorio. */
export interface FilaMovimiento extends Record<string, unknown> {
  id: string;
  fecha: string;
  tipo: Movimiento['tipo'];
  tipoTexto: string;
  descripcion: string;
  cuentas: string;
  /** "Hogar · Luz" en ingresos y gastos; vacío en transferencias. */
  categoria: string;
  /** Céntimos con signo desde el punto de vista del dinero propio. */
  monto: number;
  moneda: Moneda;
  /** Solo si hubo cambio de moneda: "→ $185,40". */
  montoDestino: number | null;
  monedaDestino: Moneda | null;
}

export function aFila(
  m: Movimiento,
  cuenta: (id: string) => Cuenta | undefined,
  categoria: (id: string) => string = () => '',
): FilaMovimiento {
  const nombre = (id: string) => cuenta(id)?.nombre ?? '¿cuenta?';
  const base = {
    id: m.id, fecha: m.fecha, tipo: m.tipo, tipoTexto: TIPO_TEXTO[m.tipo], descripcion: m.descripcion,
    categoria: m.tipo === 'transferencia' ? '' : categoria(m.categoriaId),
  };

  switch (m.tipo) {
    case 'ingreso':
      return { ...base, cuentas: nombre(m.destinoId), monto: m.monto.centimos, moneda: m.monto.moneda,
        montoDestino: null, monedaDestino: null };
    case 'gasto':
      return { ...base, cuentas: nombre(m.origenId), monto: -m.monto.centimos, moneda: m.monto.moneda,
        montoDestino: null, monedaDestino: null };
    case 'transferencia': {
      const cambio = m.monto.moneda !== m.montoDestino.moneda;
      return { ...base, cuentas: `${nombre(m.origenId)} → ${nombre(m.destinoId)}`,
        monto: m.monto.centimos, moneda: m.monto.moneda,
        montoDestino: cambio ? m.montoDestino.centimos : null,
        monedaDestino: cambio ? m.montoDestino.moneda : null };
    }
  }
}
