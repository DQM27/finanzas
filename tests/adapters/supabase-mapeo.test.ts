import { describe, expect, it } from 'vitest';
import { traducirError } from '../../src/adapters/supabase/errores';
import { catalogoAJson, filaAMovimiento, filaASaldo, movimientoAFila } from '../../src/adapters/supabase/mapeo';
import { crearCategoria, crearGrupo } from '../../src/domain/categoria';
import type { FilaMovimiento } from '../../src/adapters/supabase/tipos-db';
import { Dinero, type Moneda } from '../../src/domain/dinero';
import { ErrorDominio, ErrorInfraestructura } from '../../src/domain/errores';
import { fechaISO } from '../../src/domain/fecha';
import type { Movimiento } from '../../src/domain/movimiento';

const monedas: Record<string, Moneda> = { bac: 'CRC', moto: 'USD' };
const monedaDe = (id: string) => monedas[id]!;

function ida_y_vuelta(m: Movimiento): Movimiento {
  const fila = movimientoAFila(m);
  const completa: FilaMovimiento = {
    id: fila.id!, fecha: fila.fecha, tipo: fila.tipo, monto: fila.monto,
    descripcion: fila.descripcion ?? '',
    cuenta_origen_id: fila.cuenta_origen_id ?? null,
    cuenta_destino_id: fila.cuenta_destino_id ?? null,
    monto_destino: fila.monto_destino ?? null,
    categoria_id: fila.categoria_id ?? null,
    usuario_id: 'u', creado_en: '', actualizado_en: '',
  };
  return filaAMovimiento(completa, monedaDe);
}

describe('mapeo Supabase', () => {
  it('transferencia ₡→$ conserva ambos montos con su moneda', () => {
    const original: Movimiento = {
      id: 'm1', fecha: fechaISO('2026-12-03'), descripcion: 'Cuota moto', tipo: 'transferencia',
      origenId: 'bac', destinoId: 'moto',
      monto: Dinero.deUnidades(116000, 'CRC'), montoDestino: Dinero.deUnidades(224.54, 'USD'),
    };
    expect(movimientoAFila(original).monto_destino).toBe(22454);
    expect(ida_y_vuelta(original)).toEqual(original);
  });

  it('transferencia en la misma moneda no guarda monto destino', () => {
    const monto = Dinero.deUnidades(18500, 'CRC');
    const original: Movimiento = {
      id: 'm2', fecha: fechaISO('2026-12-03'), descripcion: '', tipo: 'transferencia',
      origenId: 'bac', destinoId: 'bac', monto, montoDestino: monto,
    };
    expect(movimientoAFila(original).monto_destino).toBeNull();
    expect(ida_y_vuelta(original)).toEqual(original);
  });

  it('una fila incompleta de la vista es un error de infraestructura', () => {
    expect(() => filaASaldo({
      id: null, usuario_id: null, nombre: null, tipo: null, moneda: null, acreedor: null,
      archivada: null, saldo_apertura: null, entradas: null, salidas: null, saldo: null,
      fecha_apertura: null,
    })).toThrowError(ErrorInfraestructura);
  });
});

describe('mapeo Supabase · categoría', () => {
  it('un gasto conserva su categoría de ida y vuelta', () => {
    const original: Movimiento = {
      id: 'm3', fecha: fechaISO('2026-12-03'), descripcion: 'Luz', tipo: 'gasto',
      origenId: 'bac', monto: Dinero.deUnidades(18300, 'CRC'), categoriaId: 'cat-luz',
    };
    expect(movimientoAFila(original).categoria_id).toBe('cat-luz');
    expect(ida_y_vuelta(original)).toEqual(original);
  });
});

describe('catalogoAJson', () => {
  it('anida cada categoría bajo su grupo, con el formato de la función atómica', () => {
    const hogar = crearGrupo({ id: 'g1', nombre: 'Hogar', tipo: 'gasto', orden: 0 });
    const ingresos = crearGrupo({ id: 'g2', nombre: 'Ingresos', tipo: 'ingreso', orden: 1 });
    const json = catalogoAJson([hogar, ingresos], [
      crearCategoria({ id: 'c1', grupo: hogar, nombre: 'Luz', naturaleza: 'necesidad' }),
      crearCategoria({ id: 'c2', grupo: ingresos, nombre: 'Salario' }),
    ]);
    expect(json).toEqual([
      { id: 'g1', nombre: 'Hogar', tipo: 'gasto', orden: 0,
        categorias: [{ id: 'c1', nombre: 'Luz', naturaleza: 'necesidad', orden: 0 }] },
      { id: 'g2', nombre: 'Ingresos', tipo: 'ingreso', orden: 1,
        categorias: [{ id: 'c2', nombre: 'Salario', naturaleza: null, orden: 0 }] },
    ]);
  });
});

describe('traducirError', () => {
  it('reglas de triggers (P0001 + hint) → mismo código del dominio', () => {
    const e = traducirError({ code: 'P0001', message: 'Un ingreso solo…', hint: 'INGRESO_A_DEUDA' }, 'registrar');
    expect(e).toBeInstanceOf(ErrorDominio);
    expect((e as ErrorDominio).codigo).toBe('INGRESO_A_DEUDA');
  });

  it('nombre repetido (23505) → NOMBRE_DUPLICADO', () => {
    const e = traducirError({ code: '23505',
      message: 'duplicate key value violates unique constraint "cuentas_nombre_unico"' }, 'guardar');
    expect((e as ErrorDominio).codigo).toBe('NOMBRE_DUPLICADO');
  });

  it('un hint desconocido o un error de red no se disfraza de error del usuario', () => {
    expect(traducirError({ code: 'P0001', message: 'x', hint: 'OTRA_COSA' }, 'registrar'))
      .toBeInstanceOf(ErrorInfraestructura);
    expect(traducirError({ message: 'Failed to fetch' }, 'listar'))
      .toBeInstanceOf(ErrorInfraestructura);
  });
});
