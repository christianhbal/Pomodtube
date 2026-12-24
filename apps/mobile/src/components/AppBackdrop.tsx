import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  useWindowDimensions,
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

const FADE_OUT_MS = 850;
const FADE_IN_MS = 1100;
const PAN_HALF_MS = 19_000;

type Props = {
  children: ReactNode;
  overlay?: ReactNode;
};

/**
 * Fondo vivo de la app en nativo: las fotos de lluvia se cruzan y panean lento
 * con el driver nativo (transform/opacity); las fotos propias se muestran
 * enteras, sin zoom, sobre un relleno desenfocado.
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
  const [fade] = useState(() => new Animated.Value(1));
  const [pan] = useState(() => new Animated.Value(0));
  const { width, height } = useWindowDimensions();

  // Si cambian las fotos (modo o archivos), volver a la primera sin parpadeo.
  useEffect(() => {
    fade.stopAnimation();
    fade.setValue(1);
  }, [fade, sources]);

  useEffect(() => {
    if (isCustom) return;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pan, {
          toValue: 1,
          duration: PAN_HALF_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pan, {
          toValue: 0,
          duration: PAN_HALF_MS,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [isCustom, pan]);

  useEffect(() => {
    if (count <= 1) return;

    const id = setInterval(() => {
      Animated.timing(fade, {
        toValue: 0,
        duration: FADE_OUT_MS,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        setRotation((current) =>
          current.sources === sources
            ? { sources, index: (current.index + 1) % count }
            : { sources, index: 1 % count },
        );
        Animated.timing(fade, {
          toValue: 1,
          duration: FADE_IN_MS,
          useNativeDriver: true,
        }).start();
      });
    }, RAIN_ROTATE_MS);

    return () => clearInterval(id);
  }, [count, fade, sources]);

  const driftX = pan.interpolate({
    inputRange: [0, 1],
    outputRange: [-width * 0.022, width * 0.022],
  });
  const driftY = pan.interpolate({
    inputRange: [0, 1],
    outputRange: [-height * 0.012, height * 0.012],
  });
  const zoom = pan.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1.12, 1.17, 1.12],
  });

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.background, { opacity: fade }]}>
        {isCustom ? (
          // Las fotos propias se muestran enteras (contain) sobre una copia
          // desenfocada de relleno, sin zoom ni paneo que recorte la foto.
          <>
            <Image
              source={sources[activeIndex]}
              blurRadius={20}
              style={styles.blurredFill}
              resizeMode="cover"
            />
            <Image
              source={sources[activeIndex]}
              style={styles.image}
              resizeMode="contain"
            />
          </>
        ) : (
          <Animated.View
            style={[
              styles.pan,
              {
                transform: [
                  { translateX: driftX },
                  { translateY: driftY },
                  { scale: zoom },
                ],
              },
            ]}
          >
            <Image
              source={sources[activeIndex]}
              style={styles.image}
              resizeMode="cover"
            />
          </Animated.View>
        )}
      </Animated.View>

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
    backgroundColor: '#08131F',
    overflow: 'hidden',
  },
  background: {
    ...StyleSheet.absoluteFill,
  },
  pan: {
    ...StyleSheet.absoluteFill,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  blurredFill: {
    ...StyleSheet.absoluteFill,
    transform: [{ scale: 1.16 }],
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
