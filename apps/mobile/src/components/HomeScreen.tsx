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
import { todayLabel } from '../lib/dailyQuote';
import { colors, radius } from '../theme';
import { useAuth } from './AuthProvider';
import { BrandLogo } from './BrandLogo';
import { DailyQuote } from './DailyQuote';
import { DailyStreakCard } from './DailyStreakCard';
import { HomeTimerCard } from './HomeTimerCard';
import type { TabKey } from './NavRail';

const RAIN_IMAGES = [
  require('../../assets/rain/rain-1.png'),
  require('../../assets/rain/rain-2.png'),
  require('../../assets/rain/rain-3.png'),
];

const ROTATE_MS = 9000;
const useNativeDriver = Platform.OS !== 'web';

type Props = {
  pomodoro: PomodoroApi;
  onNavigate: (tab: TabKey) => void;
};

export function HomeScreen({ pomodoro, onNavigate }: Props) {
  const auth = useAuth();
  const { width, height } = useWindowDimensions();
  const narrow = width < 760;
  const wideHero = width >= 1060;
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
          <BrandLogo onDark size={narrow ? 52 : 68} />
          {narrow ? (
            <Text style={styles.date} numberOfLines={1}>
              {todayLabel()}
            </Text>
          ) : (
            <DailyQuote />
          )}
        </View>

        {narrow ? <DailyQuote compact /> : null}

        <View
          style={[styles.heroRow, !wideHero && styles.heroRowStacked]}
        >
          <View style={[styles.hero, !wideHero && styles.heroStacked]}>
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
                  Abrir Complete Focus + YouTube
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
          </View>

          <HomeTimerCard
            pomodoro={pomodoro}
            wide={wideHero}
            onOpenFocus={() => onNavigate('focus')}
          />
        </View>

        <View style={[styles.bottomRow, narrow && styles.bottomRowNarrow]}>
          <DailyStreakCard narrow={narrow} />

          <View style={[styles.rainMeta, narrow && styles.rainMetaNarrow]}>
            {!narrow ? (
              <Text style={styles.rainMetaText}>Lluvia · 3 escenas</Text>
            ) : null}
            <View style={styles.dots}>
              {RAIN_IMAGES.map((_, dot) => (
                <View
                  key={dot}
                  style={[styles.dot, dot === index && styles.dotActive]}
                />
              ))}
            </View>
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
    gap: 28,
  },
  contentNarrow: {
    paddingHorizontal: 18,
    paddingLeft: 70,
    paddingVertical: 18,
    gap: 18,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  date: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.62)',
    fontSize: 10.5,
    letterSpacing: 0.6,
    marginTop: 4,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 36,
  },
  heroRowStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 20,
  },
  hero: {
    flex: 1,
    maxWidth: 650,
    gap: 14,
  },
  heroStacked: {
    flex: 0,
    width: '100%',
    maxWidth: 720,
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
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 20,
  },
  bottomRowNarrow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  rainMeta: {
    alignItems: 'flex-end',
    gap: 8,
    paddingBottom: 4,
  },
  rainMetaNarrow: {
    alignItems: 'flex-end',
  },
  rainMetaText: {
    color: 'rgba(255,255,255,0.48)',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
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
