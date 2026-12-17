import { authedFetch } from './auth';

export type YouTubeSuggestion = {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
};

export type YouTubeSuggestionsResult = {
  items: YouTubeSuggestion[];
  channel: string | null;
  basis: 'canal' | 'historial' | 'curado';
};

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function suggestionThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

/**
 * Lista local para cuando el backend no responde o no tiene YOUTUBE_API_KEY.
 * No gasta cuota de YouTube.
 */
export const CURATED_SUGGESTIONS: YouTubeSuggestion[] = [
  {
    videoId: 'jfKfPfyJRdk',
    title: 'lofi hip hop radio - beats to relax/study to',
    channel: 'Lofi Girl',
    thumbnail: suggestionThumbnail('jfKfPfyJRdk'),
  },
  {
    videoId: '4xDzrJKXOOY',
    title: 'synthwave radio - beats to chill/game to',
    channel: 'Lofi Girl',
    thumbnail: suggestionThumbnail('4xDzrJKXOOY'),
  },
  {
    videoId: '5qap5aO4i9A',
    title: 'lofi hip hop radio - beats to sleep/chill to',
    channel: 'Lofi Girl',
    thumbnail: suggestionThumbnail('5qap5aO4i9A'),
  },
];

function normalizeItems(
  raw: unknown,
  excludeVideoId: string,
): YouTubeSuggestion[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const items: YouTubeSuggestion[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const videoId = typeof item.videoId === 'string' ? item.videoId : '';

    if (
      !VIDEO_ID_RE.test(videoId) ||
      videoId === excludeVideoId ||
      seen.has(videoId)
    ) {
      continue;
    }
    seen.add(videoId);

    items.push({
      videoId,
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title
          : 'Video de YouTube',
      channel: typeof item.channel === 'string' ? item.channel : '',
      thumbnail:
        typeof item.thumbnail === 'string' && item.thumbnail.startsWith('https://')
          ? item.thumbnail
          : suggestionThumbnail(videoId),
    });
  }

  return items.slice(0, 20);
}

export async function fetchYouTubeSuggestions(
  videoId: string,
): Promise<YouTubeSuggestionsResult> {
  try {
    const response = await authedFetch(
      `/v1/youtube/related/${encodeURIComponent(videoId)}`,
    );

    if (response.ok) {
      const data = (await response.json().catch(() => null)) as {
        items?: unknown;
        channel?: unknown;
        basis?: unknown;
      } | null;
      const items = normalizeItems(data?.items, videoId);

      if (items.length > 0) {
        return {
          items,
          channel: typeof data?.channel === 'string' ? data.channel : null,
          basis: data?.basis === 'historial' ? 'historial' : 'canal',
        };
      }
    }
  } catch {
    // Sin red, backend dormido o sin cuenta: usar la lista curada.
  }

  return {
    items: CURATED_SUGGESTIONS.filter((item) => item.videoId !== videoId),
    channel: null,
    basis: 'curado',
  };
}
