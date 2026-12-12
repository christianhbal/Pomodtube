import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'focus.background.v1';
const DATA_URL_PREFIX = 'data:image/';

export type FocusBackground = {
  image: string | null;
  ready: boolean;
  error: string | null;
  save: (dataUrl: string) => Promise<void>;
  clear: () => Promise<void>;
};

/**
 * Foto de fondo del panel de foco. Es local al dispositivo: no se sincroniza
 * con la cuenta. Se guarda como data URL para sobrevivir a recargas.
 */
export function useFocusBackground(): FocusBackground {
  const [image, setImage] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (cancelled || !saved) return;
        if (saved.startsWith(DATA_URL_PREFIX)) setImage(saved);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const save = useCallback(async (dataUrl: string) => {
    setImage(dataUrl);
    setError(null);

    try {
      await AsyncStorage.setItem(STORAGE_KEY, dataUrl);
    } catch {
      setError('No se pudo guardar la imagen. Probá con una más liviana.');
    }
  }, []);

  const clear = useCallback(async () => {
    setImage(null);
    setError(null);
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);

  return { image, ready, error, save, clear };
}
