import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { TipoCuenta } from '../../domain/cuenta';
import type { Moneda } from '../../domain/dinero';
import { hoyEnCostaRica } from '../../domain/fecha';
import { Boton } from '../compartido/boton';
import { Campo } from '../compartido/campo';
import { CampoMonto } from '../compartido/campo-monto';
import { formatearFecha } from '../compartido/formato';
import { Monto } from '../compartido/monto';
import { PantallaService } from '../compartido/pantalla.service';
import { type Columna, type Fila, TablaFinanciera } from '../compartido/tabla-financiera';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

@Component({
  selector: 'app-cuentas',
  imports: [ReactiveFormsModule, Boton, Campo, CampoMonto, Monto, TablaFinanciera, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cuentas.html',
  styleUrl: './cuentas.css',
})
export class Cuentas {
  protected readonly estado = inject(EstadoService);
  protected readonly pantalla = inject(PantallaService);
  protected readonly formatearFecha = formatearFecha;

  protected readonly abriendo = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    tipo: ['activo' as TipoCuenta],
    nombre: ['', [Validators.required, Validators.maxLength(60)]],
    acreedor: ['', Validators.maxLength(60)],
    moneda: ['CRC' as Moneda],
    saldo: [null as number | null, Validators.required],
    fecha: [hoyEnCostaRica(), Validators.required],
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly tipo = computed(() => this.valores().tipo ?? 'activo');
  protected readonly moneda = computed(() => this.valores().moneda ?? 'CRC');
  protected readonly valido = computed(() => {
    const v = this.valores();
    return Boolean(v.nombre?.trim()) && v.saldo !== null && v.saldo !== undefined && v.saldo >= 0
      && Boolean(v.fecha) && (v.tipo === 'activo' || Boolean(v.acreedor?.trim()));
  });

  protected readonly activos = computed(() => this.estado.saldos().filter((s) => s.cuenta.tipo === 'activo'));
  protected readonly deudas = computed(() => this.estado.saldos().filter((s) => s.cuenta.tipo === 'deuda'));

  protected readonly columnas: Columna[] = [
    { campo: 'nombre', titulo: 'Cuenta', prioridad: 0 },
    { campo: 'acreedor', titulo: 'Acreedor', prioridad: 2 },
    { campo: 'moneda', titulo: 'Moneda', prioridad: 3, ancho: 95 },
    { campo: 'apertura', titulo: 'Apertura', tipo: 'fecha', prioridad: 3, ancho: 115 },
    { campo: 'saldoApertura', titulo: 'Saldo inicial', tipo: 'dinero', prioridad: 2 },
    { campo: 'saldo', titulo: 'Saldo actual', tipo: 'dinero', total: true, prioridad: 0, ancho: 230 },
    { campo: 'estado', titulo: 'Estado', prioridad: 3, ancho: 110 },
  ];

  protected readonly filas = computed<Fila[]>(() =>
    this.estado.saldos().map((s) => ({
      id: s.cuenta.id,
      nombre: s.cuenta.nombre,
      grupo: s.cuenta.tipo === 'activo' ? 'Mis cuentas' : 'Deudas',
      acreedor: s.cuenta.acreedor ?? '',
      moneda: s.cuenta.moneda,
      apertura: s.cuenta.fechaApertura,
      saldoApertura: s.cuenta.saldoApertura.centimos,
      saldo: s.cuenta.tipo === 'deuda' ? -s.saldo.centimos : s.saldo.centimos,
      estado: s.cuenta.archivada ? 'Archivada' : 'Activa',
      archivada: s.cuenta.archivada,
    })),
  );

  protected readonly acciones = [
    {
      etiqueta: 'Archivar',
      peligro: true,
      ejecutar: (f: Fila) => {
        if (!f['archivada']) void this.archivar(String(f['id']), String(f['nombre']));
      },
    },
  ];

  protected elegirTipo(tipo: TipoCuenta): void {
    this.form.controls.tipo.setValue(tipo);
  }

  protected alternar(): void {
    this.abriendo.update((a) => !a);
    if (!this.abriendo()) this.reiniciar();
  }

  protected async abrir(): Promise<void> {
    if (!this.valido()) return;
    const v = this.form.getRawValue();
    const ok = await this.estado.ejecutar(
      () => this.estado.app.abrirCuenta({
        nombre: v.nombre,
        tipo: v.tipo,
        moneda: v.moneda,
        saldoApertura: v.saldo ?? 0,
        fechaApertura: v.fecha,
        ...(v.tipo === 'deuda' && { acreedor: v.acreedor }),
      }),
      `Cuenta ${v.nombre.trim()} abierta`,
    );
    if (ok) {
      this.reiniciar();
      this.abriendo.set(false);
    }
  }

  protected async archivar(id: string, nombre: string): Promise<void> {
    if (!confirm(`¿Archivar ${nombre}? Ya no recibirá movimientos, pero su saldo se conserva.`)) return;
    await this.estado.ejecutar(() => this.estado.app.archivarCuenta(id), `${nombre} archivada`);
  }

  private reiniciar(): void {
    this.form.reset({ tipo: 'activo', nombre: '', acreedor: '', moneda: 'CRC', saldo: null, fecha: hoyEnCostaRica() });
  }
}
