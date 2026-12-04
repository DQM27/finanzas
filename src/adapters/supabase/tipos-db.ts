/**
 * Tipos de la base de datos (esquema public).
 * Generados con Supabase (`generate_typescript_types`) y recortados a lo que
 * usa la app. Regenerar después de cada migración que cambie columnas.
 */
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
        };
        Insert: {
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
    Functions: { [_ in never]: never };
    Enums: {
      moneda: 'CRC' | 'USD';
      tipo_cuenta: 'activo' | 'deuda';
      tipo_movimiento: 'ingreso' | 'gasto' | 'transferencia';
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type FilaCuenta = Database['public']['Tables']['cuentas']['Row'];
export type FilaMovimiento = Database['public']['Tables']['movimientos']['Row'];
export type FilaSaldo = Database['public']['Views']['saldos_cuentas']['Row'];
