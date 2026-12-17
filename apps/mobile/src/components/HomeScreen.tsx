import { useEffect, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { PomodoroApi } from '../hooks/usePomodoro';
import { colors, radius } from '../theme';
import { useAuth } from './AuthProvider';
import { BrandLogo } from './BrandLogo';
import type { TabKey } from './NavRail';

const RAIN_IMAGES = [
  require('../../assets/rain/rain-1.png'),
  require('../../assets/rain/rain-2.png'),
  require('../../assets/rain/rain-3.png'),
];

const ROTATE_MS = 9000;
const useNativeDriver = Platform.OS !== 'web';

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function todayLabel(): string {
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
}

type Props = {
  pomodoro: PomodoroApi;
  onNavigate: (tab: TabKey) => void;
};

export function HomeScreen({ pomodoro, onNavigate }: Props) {
  const auth = useAuth();
  const { width, height } = useWindowDimensions();
  const narrow = width < 760;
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

  const timerRunning = pomodoro.running || pomodoro.tryhard.running;
  const shown = pomodoro.mode === 'tryhard' ? pomodoro.tryhard.elapsed : pomodoro.remaining;
  const name =
    auth.user?.displayName?.trim() ||
    auth.user?.email?.split('@')[0] ||
    null;
  const greeting = name ? `Hola, ${name}` : 'Focora · enfoque con calma';

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.background, { opacity: fade }]}>
        <Image
          source={RAIN_IMAGES[index]}
          style={styles.backgroundImage}
          resizeMode="cover"
        />
      </Animated.View>

      <View style={styles.shade} pointerEvents="none" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          narrow ? styles.contentNarrow : null,
          { minHeight: height - 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <BrandLogo onDark size={38} />
          <Text style={styles.date} numberOfLines={1}>
            {todayLabel()}
          </Text>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>{greeting}</Text>
          <Text style={[styles.title, narrow && styles.titleNarrow]}>
            Encontrá tu foco,{'\n'}sin ruido.
          </Text>
          <Text style={styles.subtitle}>
            Pomodoro, videos de YouTube y lluvia para acompañar tus horas de
            estudio.
          </Text>

          <View style={styles.actions}>
            <Pressable
              onPress={() => onNavigate('focus')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primary,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryText}>
                {timerRunning ? 'Seguir mi foco' : 'Empezar a enfocar'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => onNavigate('stats')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondary,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryText}>Ver estadísticas</Text>
            </Pressable>
          </View>

          {timerRunning ? (
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>
                {pomodoro.mode === 'tryhard' ? 'Focus' : 'Pomodoro'} en curso ·{' '}
                {formatClock(shown)}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.bottom}>
          <View style={styles.cards}>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Sesión</Text>
              <Text style={styles.cardValue}>
                {timerRunning ? formatClock(shown) : '25 min'}
              </Text>
              <Text style={styles.cardHint}>
                {timerRunning ? 'Seguí donde quedaste' : 'Pomodoro clásico'}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardLabel}>Ambiente</Text>
              <Text style={styles.cardValue}>Lluvia</Text>
              <Text style={styles.cardHint}>Imágenes que rotan solas</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardLabel}>Video</Text>
              <Text style={styles.cardValue}>YouTube</Text>
              <Text style={styles.cardHint}>Tus videos y sugerencias</Text>
            </View>
          </View>

          <View style={styles.dots}>
            {RAIN_IMAGES.map((_, dot) => (
              <View
                key={dot}
                style={[styles.dot, dot === index && styles.dotActive]}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.videoBg,
    overflow: 'hidden',
  },
  background: {
    ...StyleSheet.absoluteFill,
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
  shade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 18, 31, 0.42)',
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 44,
    paddingLeft: 104,
    paddingVertical: 28,
    gap: 36,
  },
  contentNarrow: {
    paddingHorizontal: 18,
    paddingLeft: 70,
    paddingVertical: 20,
    gap: 24,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  date: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'capitalize',
  },
  hero: {
    width: '100%',
    maxWidth: 720,
    gap: 14,
  },
  eyebrow: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 11,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.onAccent,
    fontSize: 58,
    lineHeight: 62,
    fontWeight: '400',
    letterSpacing: -1.8,
  },
  titleNarrow: {
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1.1,
  },
  subtitle: {
    maxWidth: 520,
    color: 'rgba(255,255,255,0.78)',
    fontSize: 15,
    lineHeight: 23,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  primary: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.onAccent,
  },
  primaryText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  secondary: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  secondaryText: {
    color: colors.onAccent,
    fontSize: 14,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.8,
  },
  livePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(8,18,31,0.38)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.short,
  },
  liveText: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 12,
  },
  bottom: {
    gap: 14,
  },
  cards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    flexGrow: 1,
    flexBasis: 160,
    maxWidth: 260,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(9, 20, 34, 0.36)',
    gap: 3,
  },
  cardLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  cardValue: {
    color: colors.onAccent,
    fontSize: 17,
    fontWeight: '500',
  },
  cardHint: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  dotActive: {
    width: 20,
    backgroundColor: 'rgba(255,255,255,0.86)',
  },
});
