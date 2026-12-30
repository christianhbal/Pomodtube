import { authedFetch } from './auth';

export type AppBackgroundMode = 'default' | 'custom';

export type AppBackgroundConfig = {
  mode: AppBackgroundMode;
  images: string[];
};

export type RemoteAppBackground = AppBackgroundConfig & {
  updatedAt: string | null;
};

export const MAX_APP_BACKGROUND_IMAGES = 3;

const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,/;

export function isBackgroundImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 900_000 &&
    IMAGE_DATA_URL.test(value)
  );
}

function toMode(value: unknown): AppBackgroundMode {
  return value === 'custom' ? 'custom' : 'default';
}

function toImages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isBackgroundImageDataUrl)
    .slice(0, MAX_APP_BACKGROUND_IMAGES);
}

async function readResponse(
  response: Response,
): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await response.json();
    return data && typeof data === 'object'
      ? (data as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function fetchRemoteAppBackground(): Promise<RemoteAppBackground> {
  const response = await authedFetch('/v1/app-background');

  if (!response.ok) {
    throw new Error('app_background_fetch_failed');
  }

  const data = await readResponse(response);

  return {
    mode: toMode(data?.mode),
    images: toImages(data?.images),
    updatedAt:
      typeof data?.updatedAt === 'string' ? data.updatedAt : null,
  };
}

export async function saveRemoteAppBackground(
  config: AppBackgroundConfig,
): Promise<void> {
  const response = await authedFetch('/v1/app-background', {
    method: 'POST',
    body: JSON.stringify({
      mode: config.mode,
      images: config.images.slice(0, MAX_APP_BACKGROUND_IMAGES),
    }),
  });

  if (!response.ok) {
    throw new Error('app_background_save_failed');
  }
}
