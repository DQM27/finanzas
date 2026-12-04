import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { Naturaleza, TipoCategoria } from '../../domain/categoria';
import { Boton } from '../compartido/boton';
import { Campo } from '../compartido/campo';
import { Tarjeta } from '../compartido/tarjeta';
import { EstadoService } from '../core/estado.service';

type Formulario = 'ninguno' | 'categoria' | 'grupo';

@Component({
  selector: 'app-categorias',
  imports: [ReactiveFormsModule, Boton, Campo, Tarjeta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categorias.html',
  styleUrl: './categorias.css',
})
export class Categorias {
  protected readonly estado = inject(EstadoService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly tipo = signal<TipoCategoria>('gasto');
  protected readonly formulario = signal<Formulario>('ninguno');
  protected readonly verArchivadas = signal(false);

  protected readonly formCategoria = this.fb.group({
    grupoId: ['', Validators.required],
    nombre: ['', [Validators.required, Validators.maxLength(40)]],
    naturaleza: ['necesidad' as Naturaleza],
  });
  protected readonly formGrupo = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(40)]],
  });

  private readonly vCategoria = toSignal(this.formCategoria.valueChanges, { initialValue: this.formCategoria.getRawValue() });
  private readonly vGrupo = toSignal(this.formGrupo.valueChanges, { initialValue: this.formGrupo.getRawValue() });
  protected readonly naturaleza = computed(() => this.vCategoria().naturaleza ?? 'necesidad');
  protected readonly categoriaValida = computed(() => Boolean(this.vCategoria().grupoId && this.vCategoria().nombre?.trim()));
  protected readonly grupoValido = computed(() => Boolean(this.vGrupo().nombre?.trim()));

  protected readonly gruposDelTipo = computed(() =>
    this.estado.grupos().filter((g) => g.tipo === this.tipo() && !g.archivado),
  );

  /** Cuántos movimientos tiene cada categoría (ayuda a decidir qué archivar). */
  private readonly usos = computed(() => {
    const usos = new Map<string, number>();
    for (const m of this.estado.movimientos()) {
      if (m.tipo !== 'transferencia') usos.set(m.categoriaId, (usos.get(m.categoriaId) ?? 0) + 1);
    }
    return usos;
  });

  protected readonly secciones = computed(() =>
    this.gruposDelTipo().map((grupo) => ({
      grupo,
      categorias: this.estado
        .categorias()
        .filter((c) => c.grupoId === grupo.id && (this.verArchivadas() || !c.archivada))
        .map((c) => ({ ...c, usos: this.usos().get(c.id) ?? 0 })),
    })),
  );

  protected elegirTipo(tipo: TipoCategoria): void {
    this.tipo.set(tipo);
    this.formulario.set('ninguno');
  }

  protected abrir(formulario: Formulario): void {
    const nuevo = this.formulario() === formulario ? 'ninguno' : formulario;
    this.formulario.set(nuevo);
    if (nuevo === 'categoria') {
      this.formCategoria.reset({ grupoId: this.gruposDelTipo()[0]?.id ?? '', nombre: '', naturaleza: 'necesidad' });
    }
    if (nuevo === 'grupo') this.formGrupo.reset({ nombre: '' });
  }

  protected elegirNaturaleza(n: Naturaleza): void {
    this.formCategoria.controls.naturaleza.setValue(n);
  }

  protected async crearCategoria(): Promise<void> {
    if (!this.categoriaValida()) return;
    const v = this.formCategoria.getRawValue();
    const ok = await this.estado.ejecutar(
      () => this.estado.app.crearCategoria({
        grupoId: v.grupoId,
        nombre: v.nombre,
        naturaleza: this.tipo() === 'gasto' ? v.naturaleza : null,
      }),
      `Categoría ${v.nombre.trim()} creada`,
    );
    if (ok) this.formCategoria.patchValue({ nombre: '' });
  }

  protected async crearGrupo(): Promise<void> {
    if (!this.grupoValido()) return;
    const nombre = this.formGrupo.getRawValue().nombre;
    const ok = await this.estado.ejecutar(
      () => this.estado.app.crearGrupo({ nombre, tipo: this.tipo() }),
      `Grupo ${nombre.trim()} creado`,
    );
    if (ok) this.formulario.set('ninguno');
  }

  protected async archivar(id: string, nombre: string): Promise<void> {
    if (!confirm(`¿Archivar ${nombre}? Ya no aparecerá al registrar, pero su historial se conserva.`)) return;
    await this.estado.ejecutar(() => this.estado.app.archivarCategoria(id), `${nombre} archivada`);
  }
}
