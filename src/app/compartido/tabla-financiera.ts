import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { type CellComponent, type ColumnDefinition, TabulatorFull as Tabulator } from 'tabulator-tables';
import type { Moneda } from '../../domain/dinero';
import { formatearCentimos, formatearFecha } from './formato';

/**
 * Definición de columna independiente de Tabulator. Las pantallas solo
 * conocen estos tipos: si se cambia de librería, cambia solo este archivo.
 */
export interface Columna {
  campo: string;
  titulo: string;
  tipo?: 'texto' | 'fecha' | 'dinero';
  /** Para dinero: campo de la fila con la moneda. Por defecto "moneda". */
  campoMoneda?: string;
  /** Total al pie (solo dinero). Se suma en céntimos y separado por moneda. */
  total?: boolean;
  /** deuda: rojo · positivo: acento · auto: rojo si es negativo. */
  tono?: 'deuda' | 'positivo' | 'auto';
  /** 0 = nunca se oculta en pantallas angostas; mayor = se oculta antes. */
  prioridad?: number;
  ancho?: number;
}

export interface AccionFila {
  etiqueta: string;
  peligro?: boolean;
  ejecutar: (fila: Record<string, unknown>) => void;
}

export type Fila = Record<string, unknown>;

const escapar = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Suma exacta en céntimos (enteros), separada por moneda. */
export function totalPorMoneda(valores: unknown[], filas: Fila[], campoMoneda: string): string {
  const sumas = new Map<Moneda, number>();
  valores.forEach((v, i) => {
    const moneda = filas[i]?.[campoMoneda] as Moneda | undefined;
    if (typeof v === 'number' && moneda) sumas.set(moneda, (sumas.get(moneda) ?? 0) + v);
  });
  return [...sumas].map(([m, c]) => formatearCentimos(c, m)).join(' · ');
}

@Component({
  selector: 'app-tabla-financiera',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: '<div #contenedor class="tf"></div>',
  styleUrl: './tabla-financiera.css',
})
export class TablaFinanciera {
  readonly columnas = input.required<Columna[]>();
  readonly filas = input.required<Fila[]>();
  readonly agruparPor = input<string>();
  readonly encabezadoGrupo = input<(valor: unknown) => string>();
  readonly acciones = input<AccionFila[]>([]);
  readonly vacio = input('Sin datos');

  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('contenedor');
  private tabla: Tabulator | null = null;
  private lista = false;

  constructor() {
    afterNextRender(() => this.construir());

    // Datos inmutables: cuando cambian las filas, se reemplazan completas
    effect(() => {
      const filas = this.filas();
      untracked(() => {
        if (this.tabla && this.lista) void this.tabla.replaceData(filas);
      });
    });

    inject(DestroyRef).onDestroy(() => this.tabla?.destroy());
  }

  private construir(): void {
    const agrupar = this.agruparPor();
    const encabezado = this.encabezadoGrupo();
    this.tabla = new Tabulator(this.contenedor().nativeElement, {
      data: this.filas(),
      columns: this.definiciones(),
      layout: 'fitColumns',
      responsiveLayout: 'collapse',
      placeholder: this.vacio(),
      ...(agrupar && {
        groupBy: agrupar,
        columnCalcs: 'both',
        groupHeader: (valor: unknown, cantidad: number) =>
          `${escapar(encabezado ? encabezado(valor) : String(valor))}<span class="tf-cantidad">${cantidad}</span>`,
      }),
    });
    this.tabla.on('tableBuilt', () => {
      this.lista = true;
      void this.tabla?.replaceData(this.filas());
    });
  }

  private definiciones(): ColumnDefinition[] {
    const cols = this.columnas().map((c) => this.definicion(c));
    const acciones = this.acciones();
    if (acciones.length) {
      cols.push({
        title: '',
        field: '__acciones',
        headerSort: false,
        responsive: 0,
        hozAlign: 'right',
        width: 70 + 50 * acciones.length,
        formatter: () =>
          acciones
            .map((a, i) => `<button type="button" class="tf-accion${a.peligro ? ' tf-peligro' : ''}" data-i="${i}">${escapar(a.etiqueta)}</button>`)
            .join(''),
        cellClick: (e: UIEvent, cell: CellComponent) => {
          const boton = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
          const accion = boton ? acciones[Number(boton.dataset['i'])] : undefined;
          accion?.ejecutar(cell.getRow().getData() as Fila);
        },
      });
    }
    return cols;
  }

  private definicion(c: Columna): ColumnDefinition {
    const base: ColumnDefinition = {
      title: c.titulo,
      field: c.campo,
      responsive: c.prioridad ?? 1,
      ...(c.ancho !== undefined && { width: c.ancho }),
    };

    if (c.tipo === 'fecha') {
      return { ...base, formatter: (cell: CellComponent) => escapar(formatearFecha(String(cell.getValue()))) };
    }

    if (c.tipo === 'dinero') {
      const campoMoneda = c.campoMoneda ?? 'moneda';
      return {
        ...base,
        hozAlign: 'right',
        headerHozAlign: 'right',
        sorter: 'number',
        formatter: (cell: CellComponent) => {
          const centimos = cell.getValue() as number | null | undefined;
          if (centimos === null || centimos === undefined) return '';
          const moneda = (cell.getRow().getData() as Fila)[campoMoneda] as Moneda;
          const rojo = c.tono === 'deuda' || (c.tono !== 'positivo' && centimos < 0);
          const clase = rojo ? ' tf-deuda' : c.tono === 'positivo' ? ' tf-positivo' : '';
          return `<span class="tf-monto${clase}">${escapar(formatearCentimos(centimos, moneda))}</span>`;
        },
        ...(c.total && {
          bottomCalc: (valores: unknown[], filas: Fila[]) => totalPorMoneda(valores, filas, campoMoneda),
          bottomCalcFormatter: (cell: CellComponent) =>
            `<strong class="tf-monto">${escapar(String(cell.getValue() ?? ''))}</strong>`,
        }),
      };
    }

    return { ...base, formatter: (cell: CellComponent) => escapar(String(cell.getValue() ?? '')) };
  }
}
