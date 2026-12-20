import { createContext, useContext } from 'react';

export const RAIN_IMAGES: readonly number[] = [
  require('../../assets/rain/rain-1.jpg'),
  require('../../assets/rain/rain-2.jpg'),
  require('../../assets/rain/rain-3.jpg'),
];

export const RAIN_SCENE_COUNT = RAIN_IMAGES.length;

/** Cada cuánto cambia la escena de lluvia. */
export const RAIN_ROTATE_MS = 9000;

export const RainSceneContext = createContext(0);

/** Escena actual de lluvia, compartida con Home para los indicadores. */
export function useRainSceneIndex(): number {
  return useContext(RainSceneContext);
}
