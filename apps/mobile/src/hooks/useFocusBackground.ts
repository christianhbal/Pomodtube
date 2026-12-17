import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../components/AuthProvider';
import {
  deleteRemoteFocusBackground,
  fetchRemoteFocusBackground,
  saveRemoteFocusBackground,
} from '../lib/focusBackground';

/** Foto anónima del dispositivo (comportamiento anterior). */
const LEGACY_KEY = 'focus.background.v1';
const CLAIMED_KEY = 'focus.background.claimed.v1';
const PENDING_PREFIX = 'focus.background.pending.v1.';
const DATA_URL_PREFIX = 'data:image/';

const LOCAL_SAVE_ERROR =
  'No se pudo guardar la imagen. Probá con una más liviana.';
const REMOTE_SAVE_ERROR = 'Quedó local; no se pudo subir a tu cuenta.';
const REMOTE_DELETE_ERROR = 'No se pudo quitar de tu cuenta. Probá de nuevo.';

function userKey(userId: string): string {
  return `${LEGACY_KEY}.${userId}`;
}

function pendingKey(userId: string): string {
  return `${PENDING_PREFIX}${userId}`;
}

function isImageDataUrl(value: string | null): value is string {
  return typeof value === 'string' && value.startsWith(DATA_URL_PREFIX);
}

async function readLocal(key: string): Promise<string | null> {
  try {
    const saved = await AsyncStorage.getItem(key);
    return isImageDataUrl(saved) ? saved : null;
  } catch {
    return null;
  }
}

async function markClaimed(): Promise<void> {
  await AsyncStorage.setItem(CLAIMED_KEY, '1').catch(() => {});
}

type LoadedBackground = {
  key: string;
  image: string | null;
  ready: boolean;
  error: string | null;
};

export type FocusBackground = {
  image: string | null;
  ready: boolean;
  error: string | null;
  save: (dataUrl: string) => Promise<void>;
  clear: () => Promise<void>;
};

/**
 * Foto de fondo del panel de foco.
 * - Sin sesión: queda local al dispositivo.
 * - Con sesión: se guarda en Supabase y se cachea localmente para que aparezca
 *   al instante y siga visible sin conexión.
 * - La primera cuenta que inicie sesión puede reclamar la foto anónima que ya
 *   existía en el dispositivo.
 */
export function useFocusBackground(): FocusBackground {
  const { status, user } = useAuth();
  const userId = user?.id ?? null;
  const authenticated = status === 'authenticated' && Boolean(userId);
  const cacheKey = authenticated && userId ? userKey(userId) : LEGACY_KEY;

  const [loaded, setLoaded] = useState<LoadedBackground | null>(null);
  const loadId = useRef(0);

  // Al cambiar de cuenta, el estado de la anterior deja de mostrarse al
  // instante aunque la lectura nueva todavía no haya terminado.
  const current = loaded?.key === cacheKey ? loaded : null;
  const image = current?.image ?? null;
  const ready = status !== 'loading' && Boolean(current?.ready);
  const error = current?.error ?? null;

  useEffect(() => {
    if (status === 'loading') return;

    const id = ++loadId.current;
    let cancelled = false;
    const isCurrent = () => !cancelled && id === loadId.current;

    const publish = (
      next: Pick<LoadedBackground, 'image' | 'ready' | 'error'>,
    ) => {
      if (!isCurrent()) return;
      setLoaded({ key: cacheKey, ...next });
    };

    (async () => {
      const cached = await readLocal(cacheKey);
      if (!isCurrent()) return;

      publish({ image: cached, ready: true, error: null });

      if (!authenticated || !userId) return;

      const pending = await AsyncStorage.getItem(pendingKey(userId)).catch(
        () => null,
      );
      if (!isCurrent()) return;

      // Si falló una subida anterior, el local es más nuevo que el remoto.
      if (pending && cached) {
        try {
          await saveRemoteFocusBackground(cached);
          if (!isCurrent()) return;
          await AsyncStorage.removeItem(pendingKey(userId)).catch(() => {});
          await markClaimed();
        } catch {
          publish({ image: cached, ready: true, error: REMOTE_SAVE_ERROR });
        }
        return;
      }

      try {
        const remote = await fetchRemoteFocusBackground();
        if (!isCurrent()) return;

        if (isImageDataUrl(remote.image)) {
          publish({ image: remote.image, ready: true, error: null });
          await AsyncStorage.setItem(cacheKey, remote.image).catch(() => {});
          return;
        }

        if (cached) return;

        // Primera vez con esta cuenta: subir la foto anónima existente.
        const [legacy, claimed] = await Promise.all([
          readLocal(LEGACY_KEY),
          AsyncStorage.getItem(CLAIMED_KEY).catch(() => null),
        ]);
        if (!isCurrent() || claimed || !legacy) return;

        publish({ image: legacy, ready: true, error: null });
        await AsyncStorage.setItem(cacheKey, legacy).catch(() => {});
        await AsyncStorage.setItem(pendingKey(userId), '1').catch(() => {});

        try {
          await saveRemoteFocusBackground(legacy);
          if (!isCurrent()) return;
          await AsyncStorage.removeItem(pendingKey(userId)).catch(() => {});
          await markClaimed();
        } catch {
          publish({ image: legacy, ready: true, error: REMOTE_SAVE_ERROR });
        }
      } catch {
        // Sin red o backend dormido: queda la copia local.
      }
    })().catch(() => {
      publish({ image: null, ready: true, error: null });
    });

    return () => {
      cancelled = true;
    };
  }, [authenticated, cacheKey, status, userId]);

  const save = useCallback(
    async (dataUrl: string) => {
      if (!isImageDataUrl(dataUrl)) {
        setLoaded({
          key: cacheKey,
          image,
          ready: true,
          error: 'No pude procesar esa imagen. Probá con otra.',
        });
        return;
      }

      loadId.current += 1;
      setLoaded({ key: cacheKey, image: dataUrl, ready: true, error: null });

      try {
        await AsyncStorage.setItem(cacheKey, dataUrl);
      } catch {
        setLoaded({
          key: cacheKey,
          image: dataUrl,
          ready: true,
          error: LOCAL_SAVE_ERROR,
        });
        return;
      }

      if (!authenticated || !userId) return;

      await AsyncStorage.setItem(pendingKey(userId), '1').catch(() => {});

      try {
        await saveRemoteFocusBackground(dataUrl);
        await AsyncStorage.removeItem(pendingKey(userId)).catch(() => {});
        await markClaimed();
      } catch {
        setLoaded({
          key: cacheKey,
          image: dataUrl,
          ready: true,
          error: REMOTE_SAVE_ERROR,
        });
      }
    },
    [authenticated, cacheKey, image, userId],
  );

  const clear = useCallback(async () => {
    loadId.current += 1;

    if (authenticated && userId) {
      try {
        await deleteRemoteFocusBackground();
        await AsyncStorage.removeItem(pendingKey(userId)).catch(() => {});
        await markClaimed();
      } catch {
        setLoaded({
          key: cacheKey,
          image,
          ready: true,
          error: REMOTE_DELETE_ERROR,
        });
        return;
      }
    }

    setLoaded({ key: cacheKey, image: null, ready: true, error: null });
    await AsyncStorage.removeItem(cacheKey).catch(() => {});
  }, [authenticated, cacheKey, image, userId]);

  return { image, ready, error, save, clear };
}
