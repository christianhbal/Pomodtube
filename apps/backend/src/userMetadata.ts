import { supabaseAdmin } from './supabase.js';

const queues = new Map<string, Promise<unknown>>();

/** Metadatos de auth del usuario (respaldo cuando falta una columna/tabla). */
export async function getUserMetadata(
  userId: string,
): Promise<Record<string, unknown>> {
  try {
    const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (error || !data.user) return {};
    return { ...((data.user.user_metadata ?? {}) as Record<string, unknown>) };
  } catch {
    return {};
  }
}

/**
 * Actualiza metadatos en serie por usuario para que dos updates seguidos no se
 * pisen entre sí. Siempre parte de los metadatos frescos de Supabase.
 */
export function updateUserMetadata(
  userId: string,
  updater: (metadata: Record<string, unknown>) => Record<string, unknown>,
): Promise<void> {
  const previous = queues.get(userId) ?? Promise.resolve();

  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
      if (error || !data.user) throw error ?? new Error('user_not_found');

      const current = {
        ...((data.user.user_metadata ?? {}) as Record<string, unknown>),
      };
      const updated = updater(current);

      const { error: updateError } =
        await supabaseAdmin.auth.admin.updateUserById(userId, {
          user_metadata: updated,
        });

      if (updateError) throw updateError;
    });

  const tracked = next.catch(() => undefined);
  queues.set(userId, tracked);
  tracked.finally(() => {
    if (queues.get(userId) === tracked) queues.delete(userId);
  });

  return next;
}
