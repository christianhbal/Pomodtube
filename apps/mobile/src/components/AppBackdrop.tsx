import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  Image,
  Platform,
  StyleSheet,
  View,
} from 'react-native';

const RAIN_IMAGES = [
  require('../../assets/rain/rain-1.png'),
  require('../../assets/rain/rain-2.png'),
  require('../../assets/rain/rain-3.png'),
];

const ROTATE_MS = 9000;
const useNativeDriver = Platform.OS !== 'web';

export const RAIN_SCENE_COUNT = RAIN_IMAGES.length;

const RainSceneContext = createContext(0);

/** Escena actual de lluvia, compartida con Home para los indicadores. */
export function useRainSceneIndex(): number {
  return useContext(RainSceneContext);
}

type Props = {
  children: ReactNode;
  overlay?: ReactNode;
};

/**
 * Fondo vivo único de toda la app: las escenas de lluvia rotan acá y siguen
 * su ciclo aunque cambies de pestaña, así ninguna pantalla parece otra app.
 */
export function AppBackdrop({ children, overlay }: Props) {
  const [index, setIndex] = useState(0);
  const [fade] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const id = setInterval(() => {
      Animated.timing(fade, {
        toValue: 0,
        duration: 850,
        useNativeDriver,
      }).start(() => {
        setIndex((current) => (current + 1) % RAIN_IMAGES.length);
        Animated.timing(fade, {
          toValue: 1,
          duration: 1100,
          useNativeDriver,
        }).start();
      });
    }, ROTATE_MS);

    return () => clearInterval(id);
  }, [fade]);

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.background, { opacity: fade }]}>
        <Image
          source={RAIN_IMAGES[index]}
          style={styles.image}
          resizeMode="cover"
        />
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
  image: {
    width: '100%',
    height: '100%',
  },
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 18, 31, 0.44)',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
});
