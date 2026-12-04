import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Boton } from '../compartido/boton';
import { Campo } from '../compartido/campo';
import { formatearCentimos, formatearFecha } from '../compartido/formato';
import { PantallaService } from '../compartido/pantalla.service';
import { aFila, type FilaMovimiento } from '../compartido/presentacion';
import { type Columna, type Fila, TablaFinanciera } from '../compartido/tabla-financiera';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

@Component({
  selector: 'app-movimientos',
  imports: [Boton, Campo, TablaFinanciera, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './movimientos.html',
  styleUrl: './movimientos.css',
})
export class Movimientos {
  protected readonly estado = inject(EstadoService);
  protected readonly pantalla = inject(PantallaService);
  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearCentimos = formatearCentimos;

  protected readonly cuentaFiltro = signal('');

  protected readonly filas = computed<FilaMovimiento[]>(() => {
    const filtro = this.cuentaFiltro();
    return this.estado
      .movimientos()
      .filter((m) => !filtro || [
        m.tipo !== 'ingreso' ? m.origenId : null,
        m.tipo !== 'gasto' ? m.destinoId : null,
      ].includes(filtro))
      .map((m) => aFila(m, (id) => this.estado.cuenta(id)));
  });

  /** Para la lista del celular: agrupados por fecha, del más reciente al más antiguo. */
  protected readonly porFecha = computed(() => {
    const grupos = new Map<string, FilaMovimiento[]>();
    for (const f of this.filas()) grupos.set(f.fecha, [...(grupos.get(f.fecha) ?? []), f]);
    return [...grupos].map(([fecha, filas]) => ({ fecha, filas }));
  });

  protected readonly columnas: Columna[] = [
    { campo: 'fecha', titulo: 'Fecha', tipo: 'fecha', prioridad: 0, ancho: 100 },
    { campo: 'tipoTexto', titulo: 'Tipo', prioridad: 2, ancho: 130 },
    { campo: 'descripcion', titulo: 'Nota', prioridad: 1 },
    { campo: 'cuentas', titulo: 'Cuenta', prioridad: 1 },
    { campo: 'monto', titulo: 'Monto', tipo: 'dinero', prioridad: 0 },
    { campo: 'montoDestino', titulo: 'Recibido', tipo: 'dinero', campoMoneda: 'monedaDestino', prioridad: 3 },
  ];

  protected readonly acciones = [
    { etiqueta: 'Borrar', peligro: true, ejecutar: (f: Fila) => void this.borrar(f as FilaMovimiento) },
  ];

  protected readonly encabezadoGrupo = (valor: unknown) => formatearFecha(String(valor));

  protected alFiltrar(e: Event): void {
    this.cuentaFiltro.set((e.target as HTMLSelectElement).value);
  }

  protected montoTexto(f: FilaMovimiento): string {
    const principal = formatearCentimos(f.monto, f.moneda);
    return f.montoDestino !== null && f.monedaDestino
      ? `${principal} → ${formatearCentimos(f.montoDestino, f.monedaDestino)}`
      : principal;
  }

  protected async borrar(f: FilaMovimiento): Promise<void> {
    const detalle = `${f.tipoTexto} de ${this.montoTexto(f).replace('−', '')}${f.descripcion ? ` (${f.descripcion})` : ''}`;
    if (!confirm(`¿Borrar ${detalle}? Los saldos se recalculan.`)) return;
    await this.estado.ejecutar(() => this.estado.app.eliminarMovimiento(f.id), 'Movimiento borrado');
  }
}
