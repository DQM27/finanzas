import { beforeEach, describe, expect, it } from 'vitest';
import { dependenciasEnMemoria } from '../../src/adapters/memoria';
import { crearCasosDeUso, type CasosDeUso } from '../../src/application/casos-de-uso';
import { ErrorDominio } from '../../src/domain/errores';
import { fechaISO } from '../../src/domain/fecha';

/**
 * Mismo escenario que se verificó contra la vista SQL `saldos_cuentas`
 * en Supabase (BAC 187.725 · Moto $5.575,46 · Tasa Cero 102.500).
 * Si estas cifras cambian aquí, también deben cambiar allá.
 */
describe('casos de uso · escenario de diciembre', () => {
  let app: CasosDeUso;
  let ids: { bac: string; moto: string; tasaCero: string };
  let cat: (nombre: string) => string;

  beforeEach(async () => {
    app = crearCasosDeUso(dependenciasEnMemoria(fechaISO('2026-12-03')));
    await app.asegurarCatalogoInicial();
    const { categorias } = await app.catalogo();
    cat = (nombre) => categorias.find((c) => c.nombre === nombre)!.id;

    const bac = await app.abrirCuenta({ nombre: 'BAC', tipo: 'activo', moneda: 'CRC',
      saldoApertura: 100000, fechaApertura: '2026-12-01' });
    const moto = await app.abrirCuenta({ nombre: 'Moto', tipo: 'deuda', moneda: 'USD',
      acreedor: 'Agencia', saldoApertura: 5800, fechaApertura: '2026-12-01' });
    const tasaCero = await app.abrirCuenta({ nombre: 'Tasa Cero', tipo: 'deuda', moneda: 'CRC',
      acreedor: 'Amigo', saldoApertura: 116000, fechaApertura: '2026-12-01' });
    ids = { bac: bac.id, moto: moto.id, tasaCero: tasaCero.id };

    await app.registrarMovimiento({ tipo: 'ingreso', destinoId: ids.bac, categoriaId: cat('Salario'), monto: 232225,
      fecha: '2026-12-02', descripcion: 'Salario' });
    await app.registrarMovimiento({ tipo: 'gasto', origenId: ids.bac, categoriaId: cat('Comida'), monto: 10000,
      fecha: '2026-12-02', descripcion: 'Comida' });
    await app.registrarMovimiento({ tipo: 'gasto', origenId: ids.tasaCero, categoriaId: cat('Gustos'), monto: 5000,
      descripcion: 'Compra financiada' });
    await app.registrarMovimiento({ tipo: 'transferencia', origenId: ids.bac,
      destinoId: ids.tasaCero, monto: 18500, descripcion: 'Cuota Tasa Cero' });
    await app.registrarMovimiento({ tipo: 'transferencia', origenId: ids.bac,
      destinoId: ids.moto, monto: 116000, montoDestino: 224.54, descripcion: 'Cuota moto' });
  });

  it('calcula los saldos igual que la base de datos', async () => {
    const { saldos } = await app.estadoFinanciero();
    const saldo = (id: string) => saldos.find((s) => s.cuenta.id === id)?.saldo.centimos;

    expect(saldo(ids.bac)).toBe(18772500);
    expect(saldo(ids.moto)).toBe(557546);
    expect(saldo(ids.tasaCero)).toBe(10250000);
  });

  it('resume el patrimonio por moneda sin mezclar ₡ y $', async () => {
    const { resumen } = await app.estadoFinanciero();
    const crc = resumen.find((r) => r.moneda === 'CRC');
    const usd = resumen.find((r) => r.moneda === 'USD');

    expect(crc?.activos.unidades).toBe(187725);
    expect(crc?.deudas.unidades).toBe(102500);
    expect(crc?.patrimonio.unidades).toBe(85225);
    expect(usd?.patrimonio.unidades).toBe(-5575.46);
  });

  it('usa la fecha de hoy si no se indica', async () => {
    const m = await app.registrarMovimiento({ tipo: 'gasto', origenId: ids.bac, categoriaId: cat('Luz'), monto: 1 });
    expect(m.fecha).toBe('2026-12-03');
  });

  it('lista movimientos filtrados por cuenta, del más reciente al más antiguo', async () => {
    const movimientos = await app.listarMovimientos({ cuentaId: ids.tasaCero });
    expect(movimientos).toHaveLength(2);
    expect(movimientos.every((m, i, a) => i === 0 || a[i - 1]!.fecha >= m.fecha)).toBe(true);
  });

  it('eliminar un movimiento recalcula el saldo', async () => {
    const [ultimo] = await app.listarMovimientos({ cuentaId: ids.moto });
    await app.eliminarMovimiento(ultimo!.id);
    const { saldos } = await app.estadoFinanciero();
    expect(saldos.find((s) => s.cuenta.id === ids.moto)?.saldo.unidades).toBe(5800);
  });

  it('no permite nombres de cuenta repetidos', async () => {
    await expect(app.abrirCuenta({ nombre: 'BAC', tipo: 'activo', moneda: 'CRC', saldoApertura: 0 }))
      .rejects.toMatchObject({ codigo: 'NOMBRE_DUPLICADO' });
  });

  it('una cuenta archivada no recibe movimientos, pero su saldo sigue contando', async () => {
    await app.archivarCuenta(ids.tasaCero);
    await expect(app.registrarMovimiento({ tipo: 'gasto', origenId: ids.tasaCero, categoriaId: cat('Luz'), monto: 1 }))
      .rejects.toBeInstanceOf(ErrorDominio);
    const { resumen } = await app.estadoFinanciero();
    expect(resumen.find((r) => r.moneda === 'CRC')?.deudas.unidades).toBe(102500);
  });

  it('falla con un error claro si la cuenta no existe', async () => {
    await expect(app.registrarMovimiento({ tipo: 'gasto', origenId: 'no-existe', categoriaId: cat('Luz'), monto: 1 }))
      .rejects.toMatchObject({ codigo: 'CUENTA_NO_ENCONTRADA' });
  });

  it('crea el catálogo inicial una sola vez', async () => {
    expect(await app.asegurarCatalogoInicial()).toBe(false);
    const { grupos, categorias } = await app.catalogo();
    expect(grupos.map((g) => g.nombre)).toEqual(
      ['Hogar', 'Alimentación', 'Transporte', 'Familia', 'Servicios', 'Personal', 'Ingresos']);
    expect(categorias).toHaveLength(17);
  });

  it('exige categoría en gastos y la valida', async () => {
    await expect(app.registrarMovimiento({ tipo: 'gasto', origenId: ids.bac, categoriaId: '', monto: 1 }))
      .rejects.toMatchObject({ codigo: 'CATEGORIA_REQUERIDA' });
    await expect(app.registrarMovimiento({ tipo: 'gasto', origenId: ids.bac, categoriaId: cat('Salario'), monto: 1 }))
      .rejects.toMatchObject({ codigo: 'CATEGORIA_INCOHERENTE' });
  });

  it('una categoría archivada ya no recibe movimientos', async () => {
    await app.archivarCategoria(cat('Luz'));
    await expect(app.registrarMovimiento({ tipo: 'gasto', origenId: ids.bac, categoriaId: cat('Luz'), monto: 1 }))
      .rejects.toMatchObject({ codigo: 'CATEGORIA_ARCHIVADA' });
  });

  it('crea grupos y categorías nuevas al final del orden', async () => {
    const grupo = await app.crearGrupo({ nombre: 'Mascotas', tipo: 'gasto' });
    const categoria = await app.crearCategoria({ grupoId: grupo.id, nombre: 'Veterinario', naturaleza: 'necesidad' });
    const { grupos } = await app.catalogo();
    expect(grupos.at(-1)?.nombre).toBe('Mascotas');
    expect(categoria.tipo).toBe('gasto');
  });

  it('resume el mes: ingresos, gastos por grupo y necesidad/gusto', async () => {
    const [crc] = await app.resumenDelMes();
    expect(crc?.ingresos.unidades).toBe(232225);
    expect(crc?.gastos.unidades).toBe(15000);
    expect(crc?.porGrupo.map((g) => g.grupo.nombre)).toEqual(['Alimentación', 'Personal']);
    expect(crc?.porNaturaleza.gusto.unidades).toBe(5000);
  });

  it('dos arranques simultáneos no duplican ni dejan el catálogo a medias', async () => {
    const nueva = crearCasosDeUso(dependenciasEnMemoria(fechaISO('2026-12-03')));
    const resultados = await Promise.all([nueva.asegurarCatalogoInicial(), nueva.asegurarCatalogoInicial()]);
    expect(resultados.filter(Boolean)).toHaveLength(1);
    const { grupos, categorias } = await nueva.catalogo();
    expect([grupos.length, categorias.length]).toEqual([7, 17]);
  });

});

describe('casos de uso · quincenas', () => {
  it('arma la quincena actual con el plan y lo recibido', async () => {
    const deps = dependenciasEnMemoria(fechaISO('2026-12-03'));
    const app = crearCasosDeUso(deps);
    await app.asegurarCatalogoInicial();
    const { categorias } = await app.catalogo();
    const cat = (n: string) => categorias.find((c) => c.nombre === n)!.id;
    const bac = await app.abrirCuenta({ nombre: 'BAC', tipo: 'activo', moneda: 'CRC', saldoApertura: 0, fechaApertura: '2026-11-01' });

    for (const [id, mes, q, pago] of [['nov-2', 11, 2, '2026-11-30'], ['dic-1', 12, 1, '2026-12-15']] as const) {
      await deps.calendario.guardar({ id, anio: 2026, mes, quincena: q, inicioCorte: fechaISO('2026-11-01'),
        finCorte: fechaISO('2026-11-01'), reportarAntes: fechaISO('2026-11-01'), fechaPago: fechaISO(pago), oficial: true });
    }
    await app.crearIngresoFijo({ nombre: 'Salario neto', categoriaId: cat('Salario'), cuentaId: bac.id, monto: 232225, quincena: null });
    await app.crearIngresoPuntual({ periodoId: 'nov-2', nombre: 'Aguinaldo', categoriaId: cat('Aguinaldo'), cuentaId: bac.id, monto: 469000 });
    await app.registrarMovimiento({ tipo: 'ingreso', destinoId: bac.id, categoriaId: cat('Salario'), monto: 232225, fecha: '2026-11-30' });

    const r = await app.resumenQuincena();
    expect([r?.quincena.desde, r?.quincena.hasta]).toEqual(['2026-11-30', '2026-12-14']);
    const crc = r?.porMoneda[0];
    expect(crc?.esperado.unidades).toBe(701225);
    expect(crc?.comparacion.find((c) => c.categoriaId === cat('Aguinaldo'))?.estado).toBe('pendiente');
    expect(crc?.flujo.sobra.unidades).toBe(232225);

    // La siguiente quincena no tiene "hasta" (el calendario termina) y no lleva el aguinaldo
    const sig = await app.resumenQuincena('dic-1');
    expect(sig?.quincena.hasta).toBeNull();
    expect(sig?.porMoneda[0]?.esperado.unidades).toBe(232225);
  });

  it('rechaza un ingreso fijo con categoría de gasto y un periodo con fechas desordenadas', async () => {
    const deps = dependenciasEnMemoria(fechaISO('2026-12-03'));
    const app = crearCasosDeUso(deps);
    await app.asegurarCatalogoInicial();
    const { categorias } = await app.catalogo();
    const bac = await app.abrirCuenta({ nombre: 'BAC', tipo: 'activo', moneda: 'CRC', saldoApertura: 0 });
    await expect(app.crearIngresoFijo({ nombre: 'X', categoriaId: categorias.find((c) => c.nombre === 'Luz')!.id,
      cuentaId: bac.id, monto: 1, quincena: null })).rejects.toMatchObject({ codigo: 'CATEGORIA_INCOHERENTE' });

    await deps.calendario.guardar({ id: 'p', anio: 2026, mes: 12, quincena: 1, inicioCorte: fechaISO('2026-11-14'),
      finCorte: fechaISO('2026-12-01'), reportarAntes: fechaISO('2026-12-07'), fechaPago: fechaISO('2026-12-15'), oficial: false });
    await expect(app.actualizarPeriodo('p', { inicioCorte: '2026-11-14', finCorte: '2026-12-01',
      reportarAntes: '2026-12-20', fechaPago: '2026-12-15', oficial: true })).rejects.toMatchObject({ codigo: 'PERIODO_INVALIDO' });
  });

  it('agrega periodos nuevos y no acepta dos con la misma fecha de pago', async () => {
    const app = crearCasosDeUso(dependenciasEnMemoria(fechaISO('2026-12-03')));
    const datos = { anio: 2027, mes: 6, quincena: 2, inicioCorte: '2027-06-02', finCorte: '2027-06-16',
      reportarAntes: '2027-06-21', fechaPago: '2027-06-30', oficial: false };
    const p = await app.agregarPeriodo(datos);
    expect((await app.calendario()).map((x) => x.id)).toEqual([p.id]);
    await expect(app.agregarPeriodo({ ...datos, mes: 7, quincena: 1 })).rejects.toMatchObject({ codigo: 'PERIODO_INVALIDO' });
  });
});
