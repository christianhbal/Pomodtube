import { supabaseAdmin } from './supabase.js';
import { getUserMetadata, updateUserMetadata } from './userMetadata.js';

/**
 * Nombre visible del usuario: fuente principal `public.profiles.display_name`,
 * con respaldo en `user_metadata.displayName` si todavía no corrió la
 * migración SQL. Las consultas usan el query builder (parámetros, nunca SQL
 * concatenado).
 */
function isMissingProfilesTable(message: string | undefined): boolean {
  return Boolean(
    message &&
      /relation .*profiles.* does not exist|could not find the table .*profiles|profiles.*does not exist/i.test(
        message,
      ),
  );
}

export async function getDisplayName(userId: string): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .maybeSingle();

  if (!error && data && typeof data.display_name === 'string') {
    return data.display_name;
  }

  if (error && !isMissingProfilesTable(error.message)) {
    console.warn('[profile] no se pudo leer public.profiles:', error.message);
  }

  const metadata = await getUserMetadata(userId);
  return typeof metadata.displayName === 'string' ? metadata.displayName : '';
}

/**
 * Guarda el nombre en `public.profiles` y lo sincroniza con los metadatos de
 * Auth. Si la tabla aún no existe, deja el nombre en los metadatos para no
 * romper el registro ni el perfil; cualquier otro error de DB se propaga.
 */
export async function saveDisplayName(
  userId: string,
  displayName: string,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from('profiles')
    .upsert(
      {
        id: userId,
        display_name: displayName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );

  if (error) {
    if (!isMissingProfilesTable(error.message)) {
      throw error;
    }
    console.warn(
      '[profile] public.profiles no existe; se usa user_metadata como respaldo',
    );
  }

  await updateUserMetadata(userId, (metadata) => ({
    ...metadata,
    displayName,
  }));
}
