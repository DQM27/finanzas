import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ConsultaSaldos,
  CuentaRepositorio,
  Dependencias,
  MovimientoRepositorio,
} from '../../application/puertos';
import type { Moneda } from '../../domain/dinero';
import { ErrorInfraestructura } from '../../domain/errores';
import { hoyEnCostaRica } from '../../domain/fecha';
import { traducirError } from './errores';
import { cuentaAFila, filaACuenta, filaAMovimiento, filaASaldo, movimientoAFila } from './mapeo';
import type { Database } from './tipos-db';

export type ClienteSupabase = SupabaseClient<Database>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function crearClienteSupabase(url: string, clavePublica: string): ClienteSupabase {
  return createClient<Database>(url, clavePublica, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
}

/**
 * Adaptadores de Supabase. RLS garantiza en la base que cada consulta solo
 * ve las filas del usuario con sesión: aquí no se filtra por usuario_id
 * a propósito, para no duplicar (ni contradecir) esa regla.
 */
export function cuentasSupabase(db: ClienteSupabase): CuentaRepositorio {
  return {
    async listar() {
      const { data, error } = await db.from('cuentas').select('*').order('nombre');
      if (error) throw traducirError(error, 'listar las cuentas');
      return data.map(filaACuenta);
    },

    async obtener(id) {
      const { data, error } = await db.from('cuentas').select('*').eq('id', id).maybeSingle();
      if (error) throw traducirError(error, 'obtener la cuenta');
      return data ? filaACuenta(data) : null;
    },

    async guardar(cuenta) {
      const { error } = await db.from('cuentas').upsert(cuentaAFila(cuenta), { onConflict: 'id' });
      if (error) throw traducirError(error, 'guardar la cuenta');
    },
  };
}

export function movimientosSupabase(db: ClienteSupabase): MovimientoRepositorio {
  /** La moneda de cada movimiento se deduce de sus cuentas. */
  async function monedas(): Promise<(id: string) => Moneda> {
    const { data, error } = await db.from('cuentas').select('id, moneda');
    if (error) throw traducirError(error, 'leer las monedas de las cuentas');
    const mapa = new Map(data.map((c) => [c.id, c.moneda]));
    return (id) => {
      const moneda = mapa.get(id);
      if (!moneda) throw new ErrorInfraestructura(`Cuenta ${id} no encontrada al leer movimientos`);
      return moneda;
    };
  }

  return {
    async registrar(movimiento) {
      const { error } = await db.from('movimientos').insert(movimientoAFila(movimiento));
      if (error) throw traducirError(error, 'registrar el movimiento');
    },

    async listar(filtro = {}) {
      let consulta = db.from('movimientos').select('*')
        .order('fecha', { ascending: false })
        .order('creado_en', { ascending: false });
      if (filtro.desde) consulta = consulta.gte('fecha', filtro.desde);
      if (filtro.hasta) consulta = consulta.lte('fecha', filtro.hasta);
      if (filtro.cuentaId) {
        // Se interpola en la sintaxis de PostgREST: solo se aceptan UUID
        if (!UUID.test(filtro.cuentaId)) return [];
        consulta = consulta.or(
          `cuenta_origen_id.eq.${filtro.cuentaId},cuenta_destino_id.eq.${filtro.cuentaId}`,
        );
      }

      const [{ data, error }, monedaDe] = await Promise.all([consulta, monedas()]);
      if (error) throw traducirError(error, 'listar los movimientos');
      return data.map((f) => filaAMovimiento(f, monedaDe));
    },

    async eliminar(id) {
      const { error } = await db.from('movimientos').delete().eq('id', id);
      if (error) throw traducirError(error, 'eliminar el movimiento');
    },
  };
}

export function saldosSupabase(db: ClienteSupabase): ConsultaSaldos {
  return {
    async saldos() {
      const { data, error } = await db.from('saldos_cuentas').select('*').order('nombre');
      if (error) throw traducirError(error, 'consultar los saldos');
      return data.map(filaASaldo);
    },
  };
}

/** Raíz de composición para producción. */
export function dependenciasSupabase(db: ClienteSupabase): Dependencias {
  return {
    cuentas: cuentasSupabase(db),
    movimientos: movimientosSupabase(db),
    consultaSaldos: saldosSupabase(db),
    reloj: { hoy: () => hoyEnCostaRica() },
    ids: { nuevo: () => crypto.randomUUID() },
  };
}
