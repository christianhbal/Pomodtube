import { createContext, useContext } from 'react';

export const RAIN_IMAGES: readonly number[] = [
  require('../../assets/rain/rain-1.jpg'),
  require('../../assets/rain/rain-2.jpg'),
  require('../../assets/rain/rain-3.jpg'),
];

export const RAIN_SCENE_COUNT = RAIN_IMAGES.length;

/** Cada cuánto cambia la escena de fondo (lluvia o fotos propias). */
export const RAIN_ROTATE_MS = 60_000;

export const RainSceneContext = createContext(0);

export const RainSceneCountContext = createContext(RAIN_SCENE_COUNT);

/** Escena actual del fondo, compartida con Home para los indicadores. */
export function useRainSceneIndex(): number {
  return useContext(RainSceneContext);
}

/** Cantidad de imágenes que está rotando el fondo actual. */
export function useRainSceneCount(): number {
  return useContext(RainSceneCountContext);
}
