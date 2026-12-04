import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * En web usa sessionStorage: sobrevive a recargas de la pestaña, pero una
 * pestaña nueva arranca limpia. En móvil usa AsyncStorage, el almacenamiento
 * disponible en la app.
 */
export async function getSessionItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.sessionStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  return AsyncStorage.getItem(key);
}

export async function setSessionItem(
  key: string,
  value: string,
): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      globalThis.sessionStorage?.setItem(key, value);
    } catch {
      // Sin almacenamiento: la sesión dura lo que dure la pestaña.
    }
    return;
  }

  await AsyncStorage.setItem(key, value);
}
