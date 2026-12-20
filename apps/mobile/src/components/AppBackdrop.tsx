import {
  useEffect,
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
} from 'react-native';
import {
  RAIN_IMAGES,
  RAIN_ROTATE_MS,
  RAIN_SCENE_COUNT,
  RainSceneContext,
} from './appBackdropShared';

export { RAIN_SCENE_COUNT, useRainSceneIndex } from './appBackdropShared';

const FADE_OUT_MS = 850;
const FADE_IN_MS = 1100;
const PAN_HALF_MS = 19_000;

type Props = {
  children: ReactNode;
  overlay?: ReactNode;
};

/**
 * Fondo vivo de la app en nativo: las escenas de lluvia se cruzan y panean
 * lento con el driver nativo (transform/opacity), sin trabajo de JS por frame.
 */
export function AppBackdrop({ children, overlay }: Props) {
  const [index, setIndex] = useState(0);
  const [fade] = useState(() => new Animated.Value(1));
  const [pan] = useState(() => new Animated.Value(0));
  const { width, height } = useWindowDimensions();

  useEffect(() => {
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
  }, [pan]);

  useEffect(() => {
    const id = setInterval(() => {
      Animated.timing(fade, {
        toValue: 0,
        duration: FADE_OUT_MS,
        useNativeDriver: true,
      }).start(() => {
        setIndex((current) => (current + 1) % RAIN_SCENE_COUNT);
        Animated.timing(fade, {
          toValue: 1,
          duration: FADE_IN_MS,
          useNativeDriver: true,
        }).start();
      });
    }, RAIN_ROTATE_MS);

    return () => clearInterval(id);
  }, [fade]);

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
            source={RAIN_IMAGES[index]}
            style={styles.image}
            resizeMode="cover"
          />
        </Animated.View>
      </Animated.View>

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
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(6, 15, 27, 0.44)',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
});
