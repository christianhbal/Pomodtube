import {
  createElement,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import {
  RAIN_IMAGES,
  RAIN_ROTATE_MS,
  RainSceneContext,
  RainSceneCountContext,
} from './appBackdropShared';
import { useAppBackground } from './AppBackgroundProvider';

export {
  RAIN_SCENE_COUNT,
  useRainSceneCount,
  useRainSceneIndex,
} from './appBackdropShared';

const CROSSFADE_MS = 1200;
const PAN_SECONDS = 38;

const LAYER_STYLE: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  transition: `opacity ${CROSSFADE_MS}ms ease-in-out`,
  willChange: 'opacity',
};

const FIT_STYLE: CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  backgroundColor: '#0B1522',
  overflow: 'hidden',
};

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
 * Fondo vivo de la app en web: las fotos de lluvia se cruzan con una
 * transición CSS de opacidad y un paneo lento, resueltos por la GPU. Las fotos
 * propias se muestran enteras (contain), sin zoom, sobre un relleno desenfocado.
 */
export function AppBackdrop({ children, overlay }: Props) {
  const { config } = useAppBackground();
  const sources = useMemo<readonly ImageSourcePropType[]>(
    () =>
      config.mode === 'custom' && config.images.length > 0
        ? config.images.map((uri) => ({ uri }))
        : RAIN_IMAGES,
    [config.images, config.mode],
  );
  const count = sources.length;
  const isCustom = config.mode === 'custom' && config.images.length > 0;
  const [rotation, setRotation] = useState(() => ({ sources, index: 0 }));
  const activeIndex =
    rotation.sources === sources && count > 0 ? rotation.index % count : 0;

  useEffect(() => {
    if (count <= 1) return;

    const id = window.setInterval(() => {
      // Con la pestaña oculta no gastamos renders; al volver sigue donde estaba.
      if (document.visibilityState === 'hidden') return;
      setRotation((current) =>
        current.sources === sources
          ? { sources, index: (current.index + 1) % count }
          : { sources, index: 1 % count },
      );
    }, RAIN_ROTATE_MS);

    return () => window.clearInterval(id);
  }, [count, sources]);

  const renderLayer = (
    key: string,
    layer: number,
    source: ImageSourcePropType,
    options: { blur?: boolean; resize?: 'cover' | 'contain' } = {},
  ) =>
    createElement(
      'div',
      {
        key,
        className: 'pomodtube-rain-layer',
        style: {
          ...LAYER_STYLE,
          opacity: layer === activeIndex ? 1 : 0,
          ...(options.blur
            ? { filter: 'blur(22px)', transform: 'scale(1.16)' }
            : null),
        } as CSSProperties,
      },
      createElement(Image, {
        source,
        style: styles.image,
        resizeMode: options.resize ?? 'cover',
      }),
    );

  return (
    <View style={styles.root}>
      {isCustom
        ? createElement(
            'div',
            {
              className: 'pomodtube-backdrop-fit',
              'aria-hidden': true,
              style: FIT_STYLE,
            },
            sources.map((source, layer) =>
              renderLayer(`blur-${layer}`, layer, source, { blur: true }),
            ),
            sources.map((source, layer) =>
              renderLayer(`fit-${layer}`, layer, source, {
                resize: 'contain',
              }),
            ),
          )
        : createElement(
            'div',
            {
              className: 'pomodtube-rain-pan',
              'aria-hidden': true,
              style: PAN_STYLE,
            },
            sources.map((source, layer) =>
              renderLayer(`cover-${layer}`, layer, source),
            ),
          )}
      {createElement('style', { key: 'pomodtube-rain-css' }, RAIN_CSS)}

      <View style={styles.shade} pointerEvents="none" />

      <RainSceneContext.Provider value={activeIndex}>
        <RainSceneCountContext.Provider value={count}>
          <View style={styles.content}>{children}</View>
          {overlay}
        </RainSceneCountContext.Provider>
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
