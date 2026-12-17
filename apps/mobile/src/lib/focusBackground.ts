import { authedFetch } from './auth';

type RemoteBackground = {
  image?: unknown;
  updatedAt?: unknown;
};

export type FocusBackgroundResponse = {
  image: string | null;
  updatedAt: string | null;
};

function toImage(value: unknown): string | null {
  return typeof value === 'string' && value.startsWith('data:image/')
    ? value
    : null;
}

async function readResponse(
  response: Response,
): Promise<RemoteBackground | null> {
  try {
    return (await response.json()) as RemoteBackground;
  } catch {
    return null;
  }
}

export async function fetchRemoteFocusBackground(): Promise<FocusBackgroundResponse> {
  const response = await authedFetch('/v1/focus-background');

  if (!response.ok) {
    throw new Error('focus_background_fetch_failed');
  }

  const data = await readResponse(response);

  return {
    image: toImage(data?.image),
    updatedAt:
      typeof data?.updatedAt === 'string' ? data.updatedAt : null,
  };
}

export async function saveRemoteFocusBackground(
  image: string,
): Promise<void> {
  const response = await authedFetch('/v1/focus-background', {
    method: 'POST',
    body: JSON.stringify({ image }),
  });

  if (!response.ok) {
    throw new Error('focus_background_save_failed');
  }
}

export async function deleteRemoteFocusBackground(): Promise<void> {
  const response = await authedFetch('/v1/focus-background', {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error('focus_background_delete_failed');
  }
}
