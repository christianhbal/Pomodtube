import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireUser } from './auth.js';
import { env } from './env.js';
import { supabaseAdmin } from './supabase.js';

/**
 * Sugerencias "más de este canal".
 *
 * La API oficial ya no devuelve videos relacionados por video, pero sí
 * permite leer las subidas del canal del video actual:
 *   videos.list (1 u) + channels.list (1 u) + playlistItems.list (1 u) = 3 u.
 * El resultado se cachea 7 días en Supabase y en memoria del backend, así que
 * el costo real es casi cero comparado con search.list (100 u por llamada).
 */
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ITEMS = 20;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const VideoIdParamsSchema = z.object({
  videoId: z.string().regex(VIDEO_ID_RE),
});

type Suggestion = {
  videoId: string;
  title: string;
  channel: string;
};

type RelatedResult = {
  items: Suggestion[];
  channel: string | null;
};

type CacheEntry = RelatedResult & { expiresAt: number };

type YouTubeItem = {
  id?: string;
  snippet?: {
    title?: string;
    channelId?: string;
    channelTitle?: string;
    videoOwnerChannelTitle?: string;
    resourceId?: { videoId?: string };
    thumbnails?: {
      medium?: { url?: string };
      default?: { url?: string };
    };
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

const memoryCache = new Map<string, CacheEntry>();

class UpstreamError extends Error {
  readonly code: 'quota' | 'failed';

  constructor(code: 'quota' | 'failed') {
    super(code);
    this.code = code;
  }
}

function normalizeSuggestions(raw: unknown, excludeVideoId: string): Suggestion[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const items: Suggestion[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<Suggestion>;
    const videoId = typeof item.videoId === 'string' ? item.videoId : '';
    if (!VIDEO_ID_RE.test(videoId) || videoId === excludeVideoId) continue;
    if (seen.has(videoId)) continue;
    seen.add(videoId);

    items.push({
      videoId,
      title: typeof item.title === 'string' ? item.title : 'Video de YouTube',
      channel: typeof item.channel === 'string' ? item.channel : '',
    });
  }

  return items.slice(0, MAX_ITEMS);
}

async function readCache(videoId: string): Promise<RelatedResult | null> {
  const local = memoryCache.get(videoId);
  if (local && local.expiresAt > Date.now()) {
    return { items: local.items, channel: local.channel };
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('youtube_related_cache')
      .select('items, channel, fetched_at')
      .eq('video_id', videoId)
      .maybeSingle();

    if (error || !data) return null;

    const row = data as CacheRow;
    const fetchedAt =
      typeof row.fetched_at === 'string' ? Date.parse(row.fetched_at) : NaN;

    if (!Number.isFinite(fetchedAt) || Date.now() - fetchedAt > CACHE_TTL_MS) {
      return null;
    }

    const items = normalizeSuggestions(row.items, videoId);
    if (items.length === 0) return null;

    const channel = typeof row.channel === 'string' ? row.channel : null;
    memoryCache.set(videoId, {
      items,
      channel,
      expiresAt: fetchedAt + CACHE_TTL_MS,
    });

    return { items, channel };
  } catch {
    // La caché persistente es opcional; queda la caché en memoria.
    return null;
  }
}

async function writeCache(videoId: string, result: RelatedResult): Promise<void> {
  memoryCache.set(videoId, {
    ...result,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  try {
    await supabaseAdmin.from('youtube_related_cache').upsert(
      {
        video_id: videoId,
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

async function fetchFromChannel(videoId: string): Promise<RelatedResult> {
  // 1. Canal del video actual.
  const videoResponse = await youtubeGet('videos', {
    part: 'snippet',
    id: videoId,
  });
  const channelId = videoResponse.items?.[0]?.snippet?.channelId;
  if (!channelId) return { items: [], channel: null };

  // 2. Playlist de subidas del canal.
  const channelResponse = await youtubeGet('channels', {
    part: 'snippet,contentDetails',
    id: channelId,
  });
  const channelItem = channelResponse.items?.[0];
  const uploads = channelItem?.contentDetails?.relatedPlaylists?.uploads;
  const channelTitle = channelItem?.snippet?.title ?? null;
  if (!uploads) return { items: [], channel: channelTitle };

  // 3. Últimos videos subidos (la playlist de subidas viene del más nuevo al
  // más viejo). No hace falta search.list.
  const playlistResponse = await youtubeGet('playlistItems', {
    part: 'snippet',
    playlistId: uploads,
    maxResults: '25',
  });

  const raw = (playlistResponse.items ?? [])
    .map((item) => {
      const snippet = item.snippet;
      const id = snippet?.resourceId?.videoId ?? item.id ?? '';
      return {
        videoId: id,
        title: snippet?.title ?? 'Video de YouTube',
        channel: snippet?.videoOwnerChannelTitle ?? channelTitle ?? '',
      };
    })
    .filter((item) => {
      const title = item.title.toLowerCase();
      return title !== 'private video' && title !== 'deleted video';
    });

  const items = normalizeSuggestions(raw, videoId);
  return { items, channel: channelTitle };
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
      const cached = await readCache(videoId);

      if (cached) {
        return { ...cached, cached: true };
      }

      try {
        const result = await fetchFromChannel(videoId);
        if (result.items.length > 0) {
          await writeCache(videoId, result);
        }
        return { ...result, cached: false };
      } catch (cause) {
        if (cause instanceof UpstreamError && cause.code === 'quota') {
          return reply.status(503).send({ error: 'youtube_quota' });
        }
        return reply.status(502).send({ error: 'youtube_failed' });
      }
    },
  );
}
