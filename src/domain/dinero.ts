import { ErrorDominio } from './errores';

export const MONEDAS = ['CRC', 'USD'] as const;
export type Moneda = (typeof MONEDAS)[number];

/**
 * Valor monetario inmutable.
 *
 * Se guarda en céntimos (entero) para que la aritmética sea exacta:
 * con decimales binarios 0.1 + 0.2 !== 0.3, algo inaceptable en finanzas.
 * Nunca se mezclan monedas: sumar ₡ con $ es un error, no una conversión.
 */
export class Dinero {
  private constructor(
    readonly centimos: number,
    readonly moneda: Moneda,
  ) {}

  static deCentimos(centimos: number, moneda: Moneda): Dinero {
    if (!Number.isSafeInteger(centimos)) {
      throw new ErrorDominio('MONTO_INVALIDO', 'El monto debe ser un número entero de céntimos');
    }
    return new Dinero(centimos, moneda);
  }

  /** Desde unidades (colones o dólares). Redondea a 2 decimales. */
  static deUnidades(unidades: number, moneda: Moneda): Dinero {
    if (!Number.isFinite(unidades)) {
      throw new ErrorDominio('MONTO_INVALIDO', 'El monto no es un número válido');
    }
    return Dinero.deCentimos(Math.round(unidades * 100), moneda);
  }

  static cero(moneda: Moneda): Dinero {
    return new Dinero(0, moneda);
  }

  sumar(otro: Dinero): Dinero {
    this.exigirMismaMoneda(otro);
    return Dinero.deCentimos(this.centimos + otro.centimos, this.moneda);
  }

  restar(otro: Dinero): Dinero {
    this.exigirMismaMoneda(otro);
    return Dinero.deCentimos(this.centimos - otro.centimos, this.moneda);
  }

  esPositivo(): boolean {
    return this.centimos > 0;
  }

  esNegativo(): boolean {
    return this.centimos < 0;
  }

  esIgual(otro: Dinero): boolean {
    return this.moneda === otro.moneda && this.centimos === otro.centimos;
  }

  get unidades(): number {
    return this.centimos / 100;
  }

  private exigirMismaMoneda(otro: Dinero): void {
    if (this.moneda !== otro.moneda) {
      throw new ErrorDominio(
        'MONEDA_DISTINTA',
        `No se pueden operar montos en ${this.moneda} y ${otro.moneda}`,
      );
    }
  }
}
