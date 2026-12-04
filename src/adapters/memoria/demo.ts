import type { CasosDeUso, EntradaMovimiento } from '../../application/casos-de-uso';

/**
 * Datos ficticios para el modo demo (desarrollo y capturas).
 * Se cargan a través de los casos de uso, igual que lo haría una persona.
 */
export async function cargarDatosDemo(app: CasosDeUso): Promise<void> {
  await app.asegurarCatalogoInicial();
  const { categorias } = await app.catalogo();
  const cat = (nombre: string) => {
    const c = categorias.find((x) => x.nombre === nombre);
    if (!c) throw new Error(`Categoría demo ${nombre} no existe`);
    return c.id;
  };

  const apertura = '2026-12-01';
  const banco = await app.abrirCuenta({ nombre: 'Banco', tipo: 'activo', moneda: 'CRC',
    saldoApertura: 85000, fechaApertura: apertura });
  const prestamo = await app.abrirCuenta({ nombre: 'Préstamo personal', tipo: 'deuda', moneda: 'CRC',
    acreedor: 'Financiera', saldoApertura: 900000, fechaApertura: apertura });
  const vehiculo = await app.abrirCuenta({ nombre: 'Vehículo', tipo: 'deuda', moneda: 'USD',
    acreedor: 'Agencia', saldoApertura: 4200, fechaApertura: apertura });
  const tarjeta = await app.abrirCuenta({ nombre: 'Electrodoméstico', tipo: 'deuda', moneda: 'CRC',
    acreedor: 'Amigo', saldoApertura: 120000, fechaApertura: apertura });

  const movimientos: EntradaMovimiento[] = [
    { tipo: 'ingreso', destinoId: banco.id, categoriaId: cat('Salario'), monto: 250000, fecha: '2026-12-01', descripcion: 'Salario' },
    { tipo: 'gasto', origenId: banco.id, categoriaId: cat('Comida'), monto: 42350, fecha: '2026-12-01', descripcion: 'Supermercado' },
    { tipo: 'gasto', origenId: banco.id, categoriaId: cat('Luz'), monto: 18300, fecha: '2026-12-02', descripcion: 'Electricidad' },
    { tipo: 'transferencia', origenId: banco.id, destinoId: prestamo.id, monto: 60000,
      fecha: '2026-12-02', descripcion: 'Cuota préstamo' },
    { tipo: 'transferencia', origenId: banco.id, destinoId: vehiculo.id, monto: 95000,
      montoDestino: 185.4, fecha: '2026-12-03', descripcion: 'Cuota vehículo' },
    { tipo: 'gasto', origenId: tarjeta.id, categoriaId: cat('Gustos'), monto: 15000, fecha: '2026-12-03', descripcion: 'Compra financiada' },
    { tipo: 'gasto', origenId: banco.id, categoriaId: cat('Gasolina'), monto: 9800, fecha: '2026-12-03', descripcion: 'Gasolina' },
    { tipo: 'gasto', origenId: banco.id, categoriaId: cat('Suscripciones'), monto: 11000, fecha: '2026-12-03', descripcion: 'Claude' },
  ];

  for (const m of movimientos) await app.registrarMovimiento(m);
}
