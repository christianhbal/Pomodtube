import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { env } from './env.js';
import { supabaseAdmin, supabaseForUser } from './supabase.js';
import { getWatchedVideoIds, recordWatchedVideo } from './youtubeHistory.js';

/**
 * Sugerencias relacionadas con el video actual y el historial del usuario.
 *
 * No usa search.list (100 unidades por llamada). En su lugar:
 * - videos.list: 1 unidad por pedido (video actual + historial juntos).
 * - channels.list + playlistItems.list: 2 unidades por canal nuevo; después
 *   quedan cacheadas 7 días en memoria y en Supabase.
 * El pool son las subidas del canal actual y de los canales que el usuario ya
 * reprodujo; se ordena por parecido de título y se excluyen los ya vistos.
 */
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SUGGESTIONS = 20;
const MAX_CHANNELS = 5;
const UPLOADS_PER_CHANNEL = 25;
const MAX_IDS_PER_VIDEOS_CALL = 50;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const VideoIdParamsSchema = z.object({
  videoId: z.string().regex(VIDEO_ID_RE),
});

type Suggestion = {
  videoId: string;
  title: string;
  channel: string;
};

type CachedChannel = {
  channel: string;
  items: Suggestion[];
};

type ChannelWithUploads = CachedChannel & { channelId: string };

type VideoMeta = {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
};

type YouTubeItem = {
  id?: string;
  snippet?: {
    title?: string;
    channelId?: string;
    channelTitle?: string;
    videoOwnerChannelTitle?: string;
    resourceId?: { videoId?: string };
  };
  contentDetails?: {
    relatedPlaylists?: { uploads?: string };
  };
};

type YouTubeListResponse = { items?: YouTubeItem[] };

type CacheRow = {
  items?: unknown;
  channel?: unknown;
  fetched_at?: unknown;
};

const channelMemory = new Map<string, CachedChannel & { expiresAt: number }>();
const videoMemory = new Map<string, { meta: VideoMeta; expiresAt: number }>();

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'this',
  'that',
  'from',
  'your',
  'you',
  'are',
  'was',
  'were',
  'have',
  'has',
  'had',
  'not',
  'but',
  'all',
  'can',
  'will',
  'just',
  'video',
  'videos',
  'official',
  'music',
  'radio',
  'live',
  'full',
  'mix',
  'song',
  'songs',
  'new',
  'best',
  'audio',
  'hd',
  '4k',
  'que',
  'los',
  'las',
  'una',
  'uno',
  'por',
  'para',
  'con',
  'del',
  'como',
  'mas',
  'sus',
  'este',
  'esta',
]);

class UpstreamError extends Error {
  readonly code: 'quota' | 'failed';

  constructor(code: 'quota' | 'failed') {
    super(code);
    this.code = code;
  }
}

function channelCacheKey(channelId: string): string {
  return `channel:${channelId}`;
}

function normalizeSuggestions(raw: unknown): Suggestion[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const items: Suggestion[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<Suggestion>;
    const videoId = typeof item.videoId === 'string' ? item.videoId : '';
    if (!VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
    seen.add(videoId);

    const title =
      typeof item.title === 'string' && item.title.trim()
        ? item.title
        : 'Video de YouTube';
    const lower = title.toLowerCase();
    if (lower === 'private video' || lower === 'deleted video') continue;

    items.push({
      videoId,
      title,
      channel: typeof item.channel === 'string' ? item.channel : '',
    });
  }

  return items;
}

function isFresh(fetchedAt: unknown): fetchedAt is string {
  if (typeof fetchedAt !== 'string') return false;
  const timestamp = Date.parse(fetchedAt);
  return Number.isFinite(timestamp) && Date.now() - timestamp <= CACHE_TTL_MS;
}

async function readPersistentChannel(
  channelId: string,
): Promise<CachedChannel | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from('youtube_related_cache')
      .select('items, channel, fetched_at')
      .eq('video_id', channelCacheKey(channelId))
      .maybeSingle();

    if (error || !data) return null;

    const row = data as CacheRow;
    if (!isFresh(row.fetched_at)) return null;

    const items = normalizeSuggestions(row.items);
    if (items.length === 0) return null;

    const result: CachedChannel = {
      channel: typeof row.channel === 'string' ? row.channel : '',
      items,
    };
    channelMemory.set(channelId, {
      ...result,
      expiresAt: Date.parse(row.fetched_at) + CACHE_TTL_MS,
    });
    return result;
  } catch {
    return null;
  }
}

async function writePersistentChannel(
  channelId: string,
  result: CachedChannel,
): Promise<void> {
  try {
    await supabaseAdmin.from('youtube_related_cache').upsert(
      {
        video_id: channelCacheKey(channelId),
        items: result.items,
        channel: result.channel,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: 'video_id' },
    );
  } catch {
    // Si la tabla no existe o no tiene permisos, seguimos con memoria.
  }
}

async function youtubeGet(
  path: string,
  params: Record<string, string>,
): Promise<YouTubeListResponse> {
  const apiKey = env.YOUTUBE_API_KEY;
  if (!apiKey) throw new UpstreamError('failed');

  const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set('key', apiKey);

  let response: Response;

  try {
    response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch {
    throw new UpstreamError('failed');
  }

  if (!response.ok) {
    if (response.status === 403) {
      const body = (await response.json().catch(() => null)) as {
        error?: { errors?: { reason?: string }[] };
      } | null;
      const reason = body?.error?.errors?.[0]?.reason;
      if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
        throw new UpstreamError('quota');
      }
    }
    throw new UpstreamError('failed');
  }

  return (await response.json().catch(() => ({}))) as YouTubeListResponse;
}

async function fetchVideoMetas(
  ids: string[],
): Promise<Map<string, VideoMeta>> {
  const unique = [...new Set(ids)].filter((id) => VIDEO_ID_RE.test(id));
  const now = Date.now();

  const missing = unique.filter((id) => {
    const cached = videoMemory.get(id);
    return !cached || cached.expiresAt <= now;
  });

  if (missing.length > 0) {
    const response = await youtubeGet('videos', {
      part: 'snippet',
      id: missing.slice(0, MAX_IDS_PER_VIDEOS_CALL).join(','),
    });

    for (const item of response.items ?? []) {
      const videoId = item.id;
      const snippet = item.snippet;
      const channelId = snippet?.channelId;

      if (!videoId || !VIDEO_ID_RE.test(videoId) || !channelId) continue;

      videoMemory.set(videoId, {
        meta: {
          videoId,
          title: snippet?.title ?? 'Video de YouTube',
          channelId,
          channelTitle: snippet?.channelTitle ?? '',
        },
        expiresAt: now + CACHE_TTL_MS,
      });
    }
  }

  const result = new Map<string, VideoMeta>();
  for (const id of unique) {
    const cached = videoMemory.get(id);
    if (cached) result.set(id, cached.meta);
  }
  return result;
}

async function fetchChannelUploads(
  channelId: string,
): Promise<CachedChannel> {
  const cached = channelMemory.get(channelId);
  if (cached && cached.expiresAt > Date.now()) {
    return { channel: cached.channel, items: cached.items };
  }

  const persistent = await readPersistentChannel(channelId);
  if (persistent) return persistent;

  const channelResponse = await youtubeGet('channels', {
    part: 'snippet,contentDetails',
    id: channelId,
  });
  const channelItem = channelResponse.items?.[0];
  const channelTitle = channelItem?.snippet?.title ?? '';
  const uploads = channelItem?.contentDetails?.relatedPlaylists?.uploads;

  if (!uploads) {
    const empty: CachedChannel = { channel: channelTitle, items: [] };
    channelMemory.set(channelId, {
      ...empty,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return empty;
  }

  const playlistResponse = await youtubeGet('playlistItems', {
    part: 'snippet',
    playlistId: uploads,
    maxResults: String(UPLOADS_PER_CHANNEL),
  });

  const raw = (playlistResponse.items ?? []).map((item) => ({
    videoId: item.snippet?.resourceId?.videoId ?? '',
    title: item.snippet?.title ?? 'Video de YouTube',
    channel:
      item.snippet?.videoOwnerChannelTitle ??
      item.snippet?.channelTitle ??
      channelTitle,
  }));

  const result: CachedChannel = {
    channel: channelTitle,
    items: normalizeSuggestions(raw),
  };

  channelMemory.set(channelId, {
    ...result,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
  void writePersistentChannel(channelId, result);

  return result;
}

function titleTokens(title: string): Set<string> {
  const normalized = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return new Set(
    normalized
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 3 && !STOP_WORDS.has(token)),
  );
}

function countOverlap(tokens: Set<string>, currentTokens: Set<string>): number {
  let overlap = 0;
  for (const token of tokens) {
    if (currentTokens.has(token)) overlap += 1;
  }
  return overlap;
}

/**
 * Mezcla videos del canal actual y de los canales del historial (round-robin),
 * priorizando dentro de cada canal los títulos más parecidos al actual.
 */
function rankSuggestions(
  currentVideoId: string,
  currentTitle: string,
  uploads: ChannelWithUploads[],
  watchedIds: Set<string>,
): Suggestion[] {
  const currentTokens = titleTokens(currentTitle);
  const seen = new Set<string>();

  const groups = uploads
    .map((source) => {
      const candidates: { item: Suggestion; overlap: number; order: number }[] =
        [];

      for (const item of source.items) {
        if (
          item.videoId === currentVideoId ||
          watchedIds.has(item.videoId) ||
          seen.has(item.videoId)
        ) {
          continue;
        }
        seen.add(item.videoId);
        candidates.push({
          item,
          overlap: countOverlap(titleTokens(item.title), currentTokens),
          order: candidates.length,
        });
      }

      candidates.sort(
        (a, b) => b.overlap - a.overlap || a.order - b.order,
      );

      return candidates.map((entry) => entry.item);
    })
    .filter((candidates) => candidates.length > 0);

  const result: Suggestion[] = [];
  let round = 0;

  while (result.length < MAX_SUGGESTIONS) {
    let added = false;

    for (const candidates of groups) {
      const candidate = candidates[round];
      if (candidate) {
        result.push(candidate);
        added = true;
        if (result.length >= MAX_SUGGESTIONS) break;
      }
    }

    if (!added) break;
    round += 1;
  }

  return result;
}

export async function youtubeRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/youtube/related/:videoId',
    {
      preHandler: requireUser,
      config: { rateLimit: { max: 40, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const params = VideoIdParamsSchema.safeParse(request.params);

      if (!params.success) {
        return reply.status(400).send({ error: 'validation_error' });
      }

      if (!env.YOUTUBE_API_KEY) {
        return reply.status(503).send({ error: 'youtube_not_configured' });
      }

      const videoId = params.data.videoId;
      const supabase = supabaseForUser(request.accessToken);
      const watchedBefore = await getWatchedVideoIds(
        supabase,
        request.user.id,
      );
      const historyIds = watchedBefore
        .filter((id) => id !== videoId)
        .slice(0, 30);

      void recordWatchedVideo(supabase, request.user.id, videoId);

      try {
        const metas = await fetchVideoMetas([videoId, ...historyIds]);
        const current = metas.get(videoId);

        if (!current) {
          return { items: [], channel: null, basis: 'canal' };
        }

        const channelIds: string[] = [];
        const addChannel = (id: string) => {
          if (!id || channelIds.includes(id)) return;
          if (channelIds.length < MAX_CHANNELS) channelIds.push(id);
        };

        addChannel(current.channelId);

        for (const id of historyIds) {
          const meta = metas.get(id);
          if (meta) addChannel(meta.channelId);
        }

        const uploads = await Promise.all(
          channelIds.map(async (channelId) => {
            const data = await fetchChannelUploads(channelId);
            return { channelId, ...data };
          }),
        );

        const watchedIds = new Set(historyIds);
        const items = rankSuggestions(
          videoId,
          current.title,
          uploads,
          watchedIds,
        );

        const hasHistorySources = uploads.some(
          (source) =>
            source.channelId !== current.channelId &&
            source.items.some(
              (item) =>
                item.videoId !== videoId && !watchedIds.has(item.videoId),
            ),
        );

        return {
          items,
          channel:
            current.channelTitle || uploads[0]?.channel || null,
          basis: hasHistorySources ? 'historial' : 'canal',
        };
      } catch (cause) {
        if (cause instanceof UpstreamError && cause.code === 'quota') {
          return reply.status(503).send({ error: 'youtube_quota' });
        }
        return reply.status(502).send({ error: 'youtube_failed' });
      }
    },
  );
}
