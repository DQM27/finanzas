/**
 * Producción. La URL y la llave *publishable* de Supabase están hechas para
 * ir en el navegador: la seguridad la pone RLS, no el secreto.
 * Nunca poner aquí la service_role.
 */
export const environment = {
  modo: 'supabase' as 'supabase' | 'memoria',
  supabaseUrl: 'https://pmrytjktlyiuikxuuxpr.supabase.co',
  supabaseClave: 'sb_publishable_29DwMvfyj8Jq--LBcqxtBA_pTwWrDH4',
};
