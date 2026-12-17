import { supabaseForUser } from './supabase.js';
import { getUserMetadata, updateUserMetadata } from './userMetadata.js';

const MAX_HISTORY = 30;
const METADATA_KEY = 'youtubeHistory';
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

type UserSupabase = ReturnType<typeof supabaseForUser>;
type HistorySource = 'table' | 'metadata';

type HistoryCache = {
  ids: string[];
  source: HistorySource;
};

const cache = new Map<string, HistoryCache>();

function normalizeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const ids: string[] = [];

  for (const entry of raw) {
    if (typeof entry !== 'string' || !VIDEO_ID_RE.test(entry)) continue;
    if (seen.has(entry)) continue;
    seen.add(entry);
    ids.push(entry);
    if (ids.length >= MAX_HISTORY) break;
  }

  return ids;
}

async function loadFromTable(
  supabase: UserSupabase,
  userId: string,
): Promise<string[] | null> {
  try {
    const { data, error } = await supabase
      .from('youtube_history')
      .select('video_id')
      .eq('user_id', userId)
      .order('watched_at', { ascending: false })
      .limit(MAX_HISTORY);

    if (error) return null;

    return normalizeIds(
      (data ?? []).map((row) => (row as { video_id?: unknown }).video_id),
    );
  } catch {
    return null;
  }
}

async function loadFromMetadata(userId: string): Promise<string[]> {
  const metadata = await getUserMetadata(userId);
  return normalizeIds(metadata[METADATA_KEY]);
}

/**
 * Últimos videos reproducidos (más nuevo primero). Usa la tabla
 * `youtube_history` y, si todavía no existe, los metadatos del usuario.
 */
export async function getWatchedVideoIds(
  supabase: UserSupabase,
  userId: string,
): Promise<string[]> {
  const cached = cache.get(userId);
  if (cached) return cached.ids;

  const tableIds = await loadFromTable(supabase, userId);
  if (tableIds !== null) {
    cache.set(userId, { ids: tableIds, source: 'table' });
    return tableIds;
  }

  const ids = await loadFromMetadata(userId);
  cache.set(userId, { ids, source: 'metadata' });
  return ids;
}

/**
 * Suma el video actual al historial. Actualiza la caché en memoria al toque y
 * persiste en segundo plano para no demorar la respuesta.
 */
export async function recordWatchedVideo(
  supabase: UserSupabase,
  userId: string,
  videoId: string,
): Promise<void> {
  const current = await getWatchedVideoIds(supabase, userId);
  const entry = cache.get(userId) ?? { ids: current, source: 'metadata' as const };
  const next = [videoId, ...current.filter((id) => id !== videoId)].slice(
    0,
    MAX_HISTORY,
  );

  cache.set(userId, { ids: next, source: entry.source });

  if (entry.source === 'table') {
    void supabase
      .from('youtube_history')
      .upsert(
        {
          user_id: userId,
          video_id: videoId,
          watched_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,video_id' },
      )
      .then(
        () => undefined,
        () => undefined,
      );
    return;
  }

  void updateUserMetadata(userId, (metadata) => ({
    ...metadata,
    [METADATA_KEY]: next,
  })).catch(() => undefined);
}
