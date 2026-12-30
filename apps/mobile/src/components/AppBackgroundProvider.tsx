import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchRemoteAppBackground,
  isBackgroundImageDataUrl,
  MAX_APP_BACKGROUND_IMAGES,
  saveRemoteAppBackground,
  type AppBackgroundConfig,
  type AppBackgroundMode,
} from '../lib/appBackground';
import { useAuth } from './AuthProvider';

const STORAGE_PREFIX = 'app.background.v2';
const ANON_SCOPE = 'anon';
const CLAIMED_KEY = 'app.background.claimed.v1';

const DEFAULT_CONFIG: AppBackgroundConfig = { mode: 'default', images: [] };

const LOCAL_SAVE_ERROR =
  'No se pudo guardar en este dispositivo. Probá con una foto más liviana.';
const REMOTE_SAVE_ERROR =
  'Quedó en este dispositivo; no se pudo subir a tu cuenta.';
const PROCESS_ERROR = 'No pude procesar esa imagen. Probá con otra.';
const LIMIT_ERROR = 'Podés elegir hasta 3 fotos de fondo.';

function metaKey(scope: string): string {
  return `${STORAGE_PREFIX}.${scope}.meta`;
}

function imageKey(scope: string, index: number): string {
  return `${STORAGE_PREFIX}.${scope}.image.${index}`;
}

function pendingKey(scope: string): string {
  return `${STORAGE_PREFIX}.${scope}.pending`;
}

function normalizeConfig(config: AppBackgroundConfig): AppBackgroundConfig {
  const images = config.images
    .filter(isBackgroundImageDataUrl)
    .slice(0, MAX_APP_BACKGROUND_IMAGES);
  const mode: AppBackgroundMode =
    config.mode === 'custom' && images.length > 0 ? 'custom' : 'default';

  return { mode, images };
}

/**
 * Caché local: una clave por imagen (las data URL pueden ser grandes y en
 * Android conviene no juntarlas en un solo registro) y una meta con modo/cantidad.
 * Devuelve null si el dispositivo todavía no tiene nada guardado para el scope.
 */
async function readLocalConfig(
  scope: string,
): Promise<AppBackgroundConfig | null> {
  try {
    const rawMeta = await AsyncStorage.getItem(metaKey(scope));
    if (!rawMeta) return null;

    const meta: unknown = JSON.parse(rawMeta);
    if (!meta || typeof meta !== 'object') return null;

    const record = meta as Record<string, unknown>;
    const mode: AppBackgroundMode =
      record.mode === 'custom' ? 'custom' : 'default';
    const rawCount = Number(record.count);
    const count = Number.isInteger(rawCount)
      ? Math.min(Math.max(rawCount, 0), MAX_APP_BACKGROUND_IMAGES)
      : 0;

    if (count === 0) return { mode: 'default', images: [] };

    const pairs = await AsyncStorage.multiGet(
      Array.from({ length: count }, (_, index) => imageKey(scope, index)),
    );
    const images = pairs
      .map(([, value]) => value)
      .filter(isBackgroundImageDataUrl);

    return normalizeConfig({ mode, images });
  } catch {
    return null;
  }
}

/**
 * Primero escribe las imágenes y al final la meta: si falla a mitad de camino,
 * la meta anterior sigue apuntando a una configuración coherente.
 */
async function writeLocalConfig(
  scope: string,
  config: AppBackgroundConfig,
): Promise<void> {
  await Promise.all(
    config.images.map((image, index) =>
      AsyncStorage.setItem(imageKey(scope, index), image),
    ),
  );

  await AsyncStorage.setItem(
    metaKey(scope),
    JSON.stringify({ mode: config.mode, count: config.images.length }),
  );

  await Promise.all(
    Array.from(
      { length: MAX_APP_BACKGROUND_IMAGES - config.images.length },
      (_, offset) =>
        AsyncStorage.removeItem(
          imageKey(scope, config.images.length + offset),
        ).catch(() => undefined),
    ),
  );
}

async function markClaimed(): Promise<void> {
  await AsyncStorage.setItem(CLAIMED_KEY, '1').catch(() => undefined);
}

async function clearPending(scope: string): Promise<void> {
  await AsyncStorage.removeItem(pendingKey(scope)).catch(() => undefined);
}

type LoadedBackground = {
  scope: string;
  config: AppBackgroundConfig;
  ready: boolean;
  error: string | null;
};

export type AppBackgroundContextValue = {
  config: AppBackgroundConfig;
  ready: boolean;
  error: string | null;
  addImage: (dataUrl: string) => Promise<void>;
  replaceImage: (index: number, dataUrl: string) => Promise<void>;
  removeImage: (index: number) => Promise<void>;
  setMode: (mode: AppBackgroundMode) => Promise<void>;
  clearError: () => void;
};

const AppBackgroundContext =
  createContext<AppBackgroundContextValue | null>(null);

/**
 * Fondo de toda la app por usuario.
 * - Sin sesión: queda local en el dispositivo.
 * - Con sesión: se sincroniza con Supabase (`app_backgrounds`) y se cachea
 *   localmente por imagen para que aparezca al instante y funcione sin red.
 */
export function AppBackgroundProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const userId = user?.id ?? null;
  const authenticated = status === 'authenticated' && Boolean(userId);
  const scope =
    authenticated && userId ? `user.${userId}` : ANON_SCOPE;

  const [loaded, setLoaded] = useState<LoadedBackground | null>(null);
  const loadId = useRef(0);

  const current = loaded?.scope === scope ? loaded : null;
  const config = current?.config ?? DEFAULT_CONFIG;
  const ready = status !== 'loading' && Boolean(current?.ready);
  const error = current?.error ?? null;

  useEffect(() => {
    if (status === 'loading') return;

    const id = ++loadId.current;
    let cancelled = false;
    const isCurrent = () => !cancelled && id === loadId.current;

    const publish = (
      next: Pick<LoadedBackground, 'config' | 'ready' | 'error'>,
    ) => {
      if (!isCurrent()) return;
      setLoaded({ scope, ...next });
    };

    (async () => {
      const cached = await readLocalConfig(scope);
      if (!isCurrent()) return;

      publish({ config: cached ?? DEFAULT_CONFIG, ready: true, error: null });

      if (!authenticated || !userId) return;

      const pending = await AsyncStorage.getItem(pendingKey(scope)).catch(
        () => null,
      );
      if (!isCurrent()) return;

      // Si falló una subida anterior, el local es más nuevo que el remoto.
      if (pending && cached) {
        try {
          await saveRemoteAppBackground(cached);
          if (!isCurrent()) return;
          await clearPending(scope);
          await markClaimed();
        } catch {
          publish({ config: cached, ready: true, error: REMOTE_SAVE_ERROR });
        }
        return;
      }

      try {
        const remote = await fetchRemoteAppBackground();
        if (!isCurrent()) return;

        if (remote.updatedAt !== null) {
          const remoteConfig = normalizeConfig({
            mode: remote.mode,
            images: remote.images,
          });
          publish({ config: remoteConfig, ready: true, error: null });
          if (!isCurrent()) return;
          await writeLocalConfig(scope, remoteConfig).catch(() => undefined);
          return;
        }

        if (cached && cached.images.length > 0) {
          publish({ config: cached, ready: true, error: null });
          await AsyncStorage.setItem(pendingKey(scope), '1').catch(
            () => undefined,
          );
          if (!isCurrent()) return;
          try {
            await saveRemoteAppBackground(cached);
            if (!isCurrent()) return;
            await clearPending(scope);
            await markClaimed();
          } catch {
            publish({ config: cached, ready: true, error: REMOTE_SAVE_ERROR });
          }
          return;
        }

        if (cached) return;

        // Primera vez con esta cuenta: subir el fondo personalizado anónimo.
        const [legacy, claimed] = await Promise.all([
          readLocalConfig(ANON_SCOPE),
          AsyncStorage.getItem(CLAIMED_KEY).catch(() => null),
        ]);
        if (
          !isCurrent() ||
          claimed ||
          !legacy ||
          legacy.images.length === 0
        ) {
          return;
        }

        const legacyConfig = normalizeConfig(legacy);
        publish({ config: legacyConfig, ready: true, error: null });
        await writeLocalConfig(scope, legacyConfig).catch(() => undefined);
        await AsyncStorage.setItem(pendingKey(scope), '1').catch(
          () => undefined,
        );
        if (!isCurrent()) return;
        try {
          await saveRemoteAppBackground(legacyConfig);
          if (!isCurrent()) return;
          await clearPending(scope);
          await markClaimed();
        } catch {
          publish({
            config: legacyConfig,
            ready: true,
            error: REMOTE_SAVE_ERROR,
          });
        }
      } catch {
        // Sin red o backend dormido: queda la copia local.
      }
    })().catch(() => {
      publish({ config: DEFAULT_CONFIG, ready: true, error: null });
    });

    return () => {
      cancelled = true;
    };
  }, [authenticated, scope, status, userId]);

  const persistConfig = useCallback(
    async (
      next: AppBackgroundConfig,
      previous: AppBackgroundConfig,
    ): Promise<void> => {
      // Cualquier carga remota en curso queda vieja frente a este cambio.
      loadId.current += 1;
      const normalized = normalizeConfig(next);

      setLoaded((state) =>
        state && state.scope === scope
          ? { ...state, config: normalized, error: null }
          : state,
      );

      try {
        await writeLocalConfig(scope, normalized);
      } catch {
        setLoaded((state) =>
          state && state.scope === scope
            ? { ...state, config: previous, error: LOCAL_SAVE_ERROR }
            : state,
        );
        return;
      }

      if (!authenticated || !userId) return;

      await AsyncStorage.setItem(pendingKey(scope), '1').catch(
        () => undefined,
      );

      try {
        await saveRemoteAppBackground(normalized);
        await clearPending(scope);
        await markClaimed();
      } catch {
        setLoaded((state) =>
          state && state.scope === scope
            ? { ...state, error: REMOTE_SAVE_ERROR }
            : state,
        );
      }
    },
    [authenticated, scope, userId],
  );

  const addImage = useCallback(
    async (dataUrl: string) => {
      const previous = config;
      if (!isBackgroundImageDataUrl(dataUrl)) {
        setLoaded((state) =>
          state && state.scope === scope
            ? { ...state, error: PROCESS_ERROR }
            : state,
        );
        return;
      }
      if (previous.images.length >= MAX_APP_BACKGROUND_IMAGES) {
        setLoaded((state) =>
          state && state.scope === scope
            ? { ...state, error: LIMIT_ERROR }
            : state,
        );
        return;
      }

      await persistConfig(
        { mode: 'custom', images: [...previous.images, dataUrl] },
        previous,
      );
    },
    [config, persistConfig, scope],
  );

  const replaceImage = useCallback(
    async (index: number, dataUrl: string) => {
      const previous = config;
      if (!isBackgroundImageDataUrl(dataUrl)) {
        setLoaded((state) =>
          state && state.scope === scope
            ? { ...state, error: PROCESS_ERROR }
            : state,
        );
        return;
      }
      if (index < 0 || index >= previous.images.length) return;

      await persistConfig(
        {
          mode: 'custom',
          images: previous.images.map((image, position) =>
            position === index ? dataUrl : image,
          ),
        },
        previous,
      );
    },
    [config, persistConfig, scope],
  );

  const removeImage = useCallback(
    async (index: number) => {
      const previous = config;
      if (index < 0 || index >= previous.images.length) return;

      const images = previous.images.filter(
        (_, position) => position !== index,
      );
      await persistConfig(
        {
          mode: images.length === 0 ? 'default' : previous.mode,
          images,
        },
        previous,
      );
    },
    [config, persistConfig],
  );

  const setMode = useCallback(
    async (mode: AppBackgroundMode) => {
      const previous = config;
      if (mode === previous.mode) return;
      if (mode === 'custom' && previous.images.length === 0) return;

      await persistConfig({ ...previous, mode }, previous);
    },
    [config, persistConfig],
  );

  const clearError = useCallback(() => {
    setLoaded((state) =>
      state && state.scope === scope && state.error
        ? { ...state, error: null }
        : state,
    );
  }, [scope]);

  const value = useMemo<AppBackgroundContextValue>(
    () => ({
      config,
      ready,
      error,
      addImage,
      replaceImage,
      removeImage,
      setMode,
      clearError,
    }),
    [
      addImage,
      clearError,
      config,
      error,
      ready,
      removeImage,
      replaceImage,
      setMode,
    ],
  );

  return (
    <AppBackgroundContext.Provider value={value}>
      {children}
    </AppBackgroundContext.Provider>
  );
}

export function useAppBackground(): AppBackgroundContextValue {
  const value = useContext(AppBackgroundContext);

  if (!value) {
    throw new Error(
      'useAppBackground debe usarse dentro de AppBackgroundProvider',
    );
  }

  return value;
}
