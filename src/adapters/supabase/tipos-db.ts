/**
 * Tipos de la base de datos (esquema public).
 * Generados con Supabase (`generate_typescript_types`) y recortados a lo que
 * usa la app. Regenerar después de cada migración que cambie columnas.
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: '14.17' };
  public: {
    Tables: {
      cuentas: {
        Row: {
          acreedor: string | null;
          actualizado_en: string;
          archivada: boolean;
          creado_en: string;
          fecha_apertura: string;
          id: string;
          moneda: Database['public']['Enums']['moneda'];
          nombre: string;
          saldo_apertura: number;
          tipo: Database['public']['Enums']['tipo_cuenta'];
          usuario_id: string;
        };
        Insert: {
          acreedor?: string | null;
          archivada?: boolean;
          fecha_apertura: string;
          id?: string;
          moneda?: Database['public']['Enums']['moneda'];
          nombre: string;
          saldo_apertura?: number;
          tipo: Database['public']['Enums']['tipo_cuenta'];
          usuario_id?: string;
        };
        Update: Partial<Database['public']['Tables']['cuentas']['Insert']>;
        Relationships: [];
      };
      movimientos: {
        Row: {
          actualizado_en: string;
          creado_en: string;
          cuenta_destino_id: string | null;
          cuenta_origen_id: string | null;
          descripcion: string;
          fecha: string;
          id: string;
          monto: number;
          monto_destino: number | null;
          tipo: Database['public']['Enums']['tipo_movimiento'];
          usuario_id: string;
          categoria_id: string | null;
        };
        Insert: {
          categoria_id?: string | null;
          cuenta_destino_id?: string | null;
          cuenta_origen_id?: string | null;
          descripcion?: string;
          fecha: string;
          id?: string;
          monto: number;
          monto_destino?: number | null;
          tipo: Database['public']['Enums']['tipo_movimiento'];
          usuario_id?: string;
        };
        Update: Partial<Database['public']['Tables']['movimientos']['Insert']>;
        Relationships: [];
      };
      grupos_categoria: {
        Row: {
          id: string;
          usuario_id: string;
          nombre: string;
          tipo: Database['public']['Enums']['tipo_categoria'];
          orden: number;
          archivado: boolean;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          usuario_id?: string;
          nombre: string;
          tipo: Database['public']['Enums']['tipo_categoria'];
          orden?: number;
          archivado?: boolean;
        };
        Update: Partial<Database['public']['Tables']['grupos_categoria']['Insert']>;
        Relationships: [];
      };
      categorias: {
        Row: {
          id: string;
          usuario_id: string;
          grupo_id: string;
          nombre: string;
          naturaleza: Database['public']['Enums']['naturaleza_gasto'] | null;
          orden: number;
          archivada: boolean;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          usuario_id?: string;
          grupo_id: string;
          nombre: string;
          naturaleza?: Database['public']['Enums']['naturaleza_gasto'] | null;
          orden?: number;
          archivada?: boolean;
        };
        Update: Partial<Database['public']['Tables']['categorias']['Insert']>;
        Relationships: [];
      };
      periodos_pago: {
        Row: {
          id: string; usuario_id: string; anio: number; mes: number; quincena: number;
          inicio_corte: string; fin_corte: string; reportar_antes: string; fecha_pago: string;
          oficial: boolean; creado_en: string; actualizado_en: string;
        };
        Insert: {
          id?: string; usuario_id?: string; anio: number; mes: number; quincena: number;
          inicio_corte: string; fin_corte: string; reportar_antes: string; fecha_pago: string; oficial?: boolean;
        };
        Update: Partial<Database['public']['Tables']['periodos_pago']['Insert']>;
        Relationships: [];
      };
      ingresos_fijos: {
        Row: {
          id: string; usuario_id: string; nombre: string; categoria_id: string; cuenta_id: string;
          monto: number; quincena: number | null; activo: boolean; creado_en: string; actualizado_en: string;
        };
        Insert: {
          id?: string; usuario_id?: string; nombre: string; categoria_id: string; cuenta_id: string;
          monto: number; quincena?: number | null; activo?: boolean;
        };
        Update: Partial<Database['public']['Tables']['ingresos_fijos']['Insert']>;
        Relationships: [];
      };
      ingresos_puntuales: {
        Row: {
          id: string; usuario_id: string; periodo_id: string; nombre: string; categoria_id: string;
          cuenta_id: string; monto: number; creado_en: string; actualizado_en: string;
        };
        Insert: {
          id?: string; usuario_id?: string; periodo_id: string; nombre: string; categoria_id: string;
          cuenta_id: string; monto: number;
        };
        Update: Partial<Database['public']['Tables']['ingresos_puntuales']['Insert']>;
        Relationships: [];
      };
    };
    Views: {
      saldos_cuentas: {
        Row: {
          acreedor: string | null;
          archivada: boolean | null;
          entradas: number | null;
          fecha_apertura: string | null;
          id: string | null;
          moneda: Database['public']['Enums']['moneda'] | null;
          nombre: string | null;
          saldo: number | null;
          saldo_apertura: number | null;
          salidas: number | null;
          tipo: Database['public']['Enums']['tipo_cuenta'] | null;
          usuario_id: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      crear_catalogo_inicial: { Args: { p_grupos: Json }; Returns: boolean };
    };
    Enums: {
      moneda: 'CRC' | 'USD';
      tipo_cuenta: 'activo' | 'deuda';
      tipo_movimiento: 'ingreso' | 'gasto' | 'transferencia';
      tipo_categoria: 'gasto' | 'ingreso';
      naturaleza_gasto: 'necesidad' | 'gusto';
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type FilaCuenta = Database['public']['Tables']['cuentas']['Row'];
export type FilaMovimiento = Database['public']['Tables']['movimientos']['Row'];
export type FilaSaldo = Database['public']['Views']['saldos_cuentas']['Row'];
export type FilaGrupo = Database['public']['Tables']['grupos_categoria']['Row'];
export type FilaCategoria = Database['public']['Tables']['categorias']['Row'];
export type FilaPeriodo = Database['public']['Tables']['periodos_pago']['Row'];
export type FilaIngresoFijo = Database['public']['Tables']['ingresos_fijos']['Row'];
export type FilaIngresoPuntual = Database['public']['Tables']['ingresos_puntuales']['Row'];
