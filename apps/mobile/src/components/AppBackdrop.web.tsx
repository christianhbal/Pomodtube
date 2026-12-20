import {
  createElement,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Image, StyleSheet, View } from 'react-native';
import {
  RAIN_IMAGES,
  RAIN_ROTATE_MS,
  RAIN_SCENE_COUNT,
  RainSceneContext,
} from './appBackdropShared';

export { RAIN_SCENE_COUNT, useRainSceneIndex } from './appBackdropShared';

const CROSSFADE_MS = 1200;
const PAN_SECONDS = 38;

// Todo lo animado queda en el compositor (transform/opacity): el hilo de JS
// no trabaja durante el paneo ni durante el cruce entre escenas.
const RAIN_CSS = `
@keyframes pomodtube-rain-pan {
  0% { transform: scale(1.12) translate3d(-2.2%, -1.2%, 0); }
  50% { transform: scale(1.17) translate3d(2.2%, 1.2%, 0); }
  100% { transform: scale(1.12) translate3d(-2.2%, -1.2%, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .pomodtube-rain-pan { animation: none !important; }
  .pomodtube-rain-layer { transition: none !important; }
}
`;

const PAN_STYLE: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  animation: `pomodtube-rain-pan ${PAN_SECONDS}s ease-in-out infinite`,
  willChange: 'transform',
  transform: 'translateZ(0)',
};

type Props = {
  children: ReactNode;
  overlay?: ReactNode;
};

/**
 * Fondo vivo de la app en web: las escenas de lluvia se cruzan con una
 * transición CSS de opacidad y un paneo lento, ambos resueltos por la GPU.
 */
export function AppBackdrop({ children, overlay }: Props) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      // Con la pestaña oculta no gastamos renders; al volver sigue donde estaba.
      if (document.visibilityState === 'hidden') return;
      setIndex((current) => (current + 1) % RAIN_SCENE_COUNT);
    }, RAIN_ROTATE_MS);

    return () => window.clearInterval(id);
  }, []);

  return (
    <View style={styles.root}>
      {createElement(
        'div',
        {
          className: 'pomodtube-rain-pan',
          'aria-hidden': true,
          style: PAN_STYLE,
        },
        RAIN_IMAGES.map((source, layer) =>
          createElement(
            'div',
            {
              key: layer,
              className: 'pomodtube-rain-layer',
              style: {
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                opacity: layer === index ? 1 : 0,
                transition: `opacity ${CROSSFADE_MS}ms ease-in-out`,
                willChange: 'opacity',
              } as CSSProperties,
            },
            createElement(Image, {
              source,
              style: styles.image,
              resizeMode: 'cover',
            }),
          ),
        ),
      )}
      {createElement('style', { key: 'pomodtube-rain-css' }, RAIN_CSS)}

      <View style={styles.shade} pointerEvents="none" />

      <RainSceneContext.Provider value={index}>
        <View style={styles.content}>{children}</View>
        {overlay}
      </RainSceneContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#08131F',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(6, 15, 27, 0.44)',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
});
