import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

/**
 * Todas las consultas usan el query builder de Supabase (PostgREST): los
 * filtros y valores viajan como parámetros, nunca como SQL concatenado. No
 * agregar SQL crudo ni `.or()`/`.filter()` con texto que venga del usuario.
 */
const baseOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
};

/** Cliente público: login, validación de JWT y refresh. */
export const supabaseAuth = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY,
  baseOptions,
);

/** Cliente admin: solo para crear usuarios desde el registro. */
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  baseOptions,
);

/** Cliente con el JWT del usuario: las consultas pasan por RLS. */
export function supabaseForUser(accessToken: string) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    ...baseOptions,
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  });
}
