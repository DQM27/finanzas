import type { Cuenta } from './cuenta';
import { Dinero, type Moneda } from './dinero';
import { aplicaEn, type IngresoFijo, type IngresoPuntual } from './ingreso-esperado';
import type { Movimiento } from './movimiento';
import type { Quincena } from './periodo';

/**
 * Resumen de una quincena de gasto (de pago a pago):
 *
 *  1. Esperado vs. recibido, por categoría de ingreso. Si se esperaban
 *     ₡232.225 de Salario y entró esa cifra con esa categoría, está recibido.
 *  2. Flujo de caja de las cuentas propias. Separa lo que la hoja mezclaba
 *     como "pagos":
 *       gastado          consumo pagado desde cuentas propias
 *       pagado a deudas  cuotas y abonos: no es gasto (baja la deuda),
 *                        pero sí sale plata de la cuenta
 *       compras a crédito  consumo financiado: es gasto pero no sale plata
 *                          ahora (aumenta una deuda); informativo
 *     sobra = recibido + préstamos recibidos − gastado − pagado a deudas
 */
export interface LineaEsperada {
  readonly origen: 'fijo' | 'puntual';
  readonly id: string;
  readonly nombre: string;
  readonly categoriaId: string;
  readonly monto: Dinero;
}

export type EstadoIngreso = 'recibido' | 'parcial' | 'pendiente' | 'no_planeado';

export interface ComparacionCategoria {
  readonly categoriaId: string;
  readonly lineas: readonly LineaEsperada[];
  readonly esperado: Dinero;
  readonly recibido: Dinero;
  /** recibido − esperado (negativo = falta por llegar). */
  readonly diferencia: Dinero;
  readonly estado: EstadoIngreso;
}

export interface FlujoQuincena {
  readonly recibido: Dinero;
  readonly prestamosRecibidos: Dinero;
  readonly gastado: Dinero;
  readonly pagadoADeudas: Dinero;
  readonly comprasACredito: Dinero;
  readonly sobra: Dinero;
}

export interface ResumenQuincenaMoneda {
  readonly moneda: Moneda;
  readonly esperado: Dinero;
  readonly comparacion: readonly ComparacionCategoria[];
  readonly flujo: FlujoQuincena;
}

export interface ResumenQuincena {
  readonly quincena: Quincena;
  readonly porMoneda: readonly ResumenQuincenaMoneda[];
}

interface Acumulado {
  esperado: Map<string, { lineas: LineaEsperada[]; total: number }>;
  recibidoPorCategoria: Map<string, number>;
  recibido: number;
  prestamos: number;
  gastado: number;
  pagado: number;
  credito: number;
}

export function resumirQuincena(datos: {
  quincena: Quincena;
  fijos: readonly IngresoFijo[];
  puntuales: readonly IngresoPuntual[];
  movimientos: readonly Movimiento[];
  cuentas: readonly Cuenta[];
}): ResumenQuincena {
  const { quincena } = datos;
  const tipoCuenta = new Map(datos.cuentas.map((c) => [c.id, c.tipo]));
  const enQuincena = (fecha: string) => fecha >= quincena.desde && (quincena.hasta === null || fecha <= quincena.hasta);

  const porMoneda = new Map<Moneda, Acumulado>();
  const acc = (m: Moneda): Acumulado => {
    let a = porMoneda.get(m);
    if (!a) {
      a = { esperado: new Map(), recibidoPorCategoria: new Map(), recibido: 0, prestamos: 0, gastado: 0, pagado: 0, credito: 0 };
      porMoneda.set(m, a);
    }
    return a;
  };

  // 1. Lo esperado
  const lineas: LineaEsperada[] = [
    ...datos.fijos.filter((f) => aplicaEn(f, quincena.periodo)).map((f) => ({
      origen: 'fijo' as const, id: f.id, nombre: f.nombre, categoriaId: f.categoriaId, monto: f.monto })),
    ...datos.puntuales.filter((p) => p.periodoId === quincena.periodo.id).map((p) => ({
      origen: 'puntual' as const, id: p.id, nombre: p.nombre, categoriaId: p.categoriaId, monto: p.monto })),
  ];
  for (const l of lineas) {
    const a = acc(l.monto.moneda);
    const e = a.esperado.get(l.categoriaId) ?? { lineas: [], total: 0 };
    e.lineas.push(l);
    e.total += l.monto.centimos;
    a.esperado.set(l.categoriaId, e);
  }

  // 2. Lo que pasó
  for (const m of datos.movimientos) {
    if (!enQuincena(m.fecha)) continue;
    switch (m.tipo) {
      case 'ingreso': {
        const a = acc(m.monto.moneda);
        a.recibido += m.monto.centimos;
        a.recibidoPorCategoria.set(m.categoriaId, (a.recibidoPorCategoria.get(m.categoriaId) ?? 0) + m.monto.centimos);
        break;
      }
      case 'gasto': {
        const a = acc(m.monto.moneda);
        if (tipoCuenta.get(m.origenId) === 'deuda') a.credito += m.monto.centimos;
        else a.gastado += m.monto.centimos;
        break;
      }
      case 'transferencia': {
        const origen = tipoCuenta.get(m.origenId);
        const destino = tipoCuenta.get(m.destinoId);
        if (origen === 'activo' && destino === 'deuda') acc(m.monto.moneda).pagado += m.monto.centimos;
        if (origen === 'deuda' && destino === 'activo') acc(m.montoDestino.moneda).prestamos += m.montoDestino.centimos;
        break;
      }
    }
  }

  return {
    quincena,
    porMoneda: [...porMoneda].map(([moneda, a]) => {
      const d = (c: number) => Dinero.deCentimos(c, moneda);
      const categorias = new Set([...a.esperado.keys(), ...a.recibidoPorCategoria.keys()]);
      const comparacion = [...categorias].map((categoriaId) => {
        const esperado = a.esperado.get(categoriaId)?.total ?? 0;
        const recibido = a.recibidoPorCategoria.get(categoriaId) ?? 0;
        const estado: EstadoIngreso =
          esperado === 0 ? 'no_planeado'
          : recibido >= esperado ? 'recibido'
          : recibido > 0 ? 'parcial'
          : 'pendiente';
        return {
          categoriaId,
          lineas: a.esperado.get(categoriaId)?.lineas ?? [],
          esperado: d(esperado),
          recibido: d(recibido),
          diferencia: d(recibido - esperado),
          estado,
        };
      });
      const esperadoTotal = [...a.esperado.values()].reduce((s, e) => s + e.total, 0);
      return {
        moneda,
        esperado: d(esperadoTotal),
        comparacion,
        flujo: {
          recibido: d(a.recibido),
          prestamosRecibidos: d(a.prestamos),
          gastado: d(a.gastado),
          pagadoADeudas: d(a.pagado),
          comprasACredito: d(a.credito),
          sobra: d(a.recibido + a.prestamos - a.gastado - a.pagado),
        },
      };
    }),
  };
}
