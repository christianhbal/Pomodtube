import { useState } from 'react';
import {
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
import { useRainSceneCount, useRainSceneIndex } from './AppBackdrop';
import { AppBackgroundModal } from './AppBackgroundModal';
import { useAppBackground } from './AppBackgroundProvider';
import { BackgroundToggle } from './BackgroundToggle';
import { useAuth } from './AuthProvider';
import { BrandLogo } from './BrandLogo';
import { DailyQuote } from './DailyQuote';
import { DailyStreakCard } from './DailyStreakCard';
import { HomeTimerCard } from './HomeTimerCard';
import type { TabKey } from './NavRail';

type Props = {
  pomodoro: PomodoroApi;
  onNavigate: (tab: TabKey) => void;
};

export function HomeScreen({ pomodoro, onNavigate }: Props) {
  const auth = useAuth();
  const { config, ready: backgroundReady, setMode } = useAppBackground();
  const { width, height } = useWindowDimensions();
  const narrow = width < 760;
  const wideHero = width >= 1060;
  const sceneIndex = useRainSceneIndex();
  const sceneCount = useRainSceneCount();
  const [backgroundModalOpen, setBackgroundModalOpen] = useState(false);

  const customBackground =
    config.mode === 'custom' && config.images.length > 0;
  const backgroundLabel = customBackground
    ? `Fondo propio · ${config.images.length} ${
        config.images.length === 1 ? 'foto' : 'fotos'
      }`
    : 'Lluvia · café y estudio';

  const name =
    auth.user?.displayName?.trim() ||
    auth.user?.email?.split('@')[0] ||
    null;
  const greeting = name ? `Hola, ${name}` : 'Pomodtube · enfoque con calma';
  const focusCta =
    auth.status === 'anonymous'
      ? 'Iniciá sesión para acceder a YouTube'
      : 'Abrir Complete Focus + YouTube';

  const handleDefaultBackground = () => {
    if (config.mode !== 'default') void setMode('default');
  };

  const handleCustomBackground = () => {
    if (config.images.length > 0 && config.mode !== 'custom') {
      void setMode('custom');
    }
    setBackgroundModalOpen(true);
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          narrow ? styles.contentNarrow : null,
          { minHeight: height - 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.top, narrow && styles.topNarrow]}>
          <BrandLogo
            onDark
            size={narrow ? 52 : 68}
            wordScale={narrow ? 0.47 : undefined}
          />
          {narrow ? (
            <Text style={styles.date} numberOfLines={2}>
              {todayLabel()}
            </Text>
          ) : (
            <DailyQuote />
          )}
        </View>

        {narrow ? <DailyQuote compact /> : null}

        <View style={styles.heroRow}>
          <View style={styles.hero}>
            <Text style={styles.eyebrow}>{greeting}</Text>
            <Text style={[styles.title, narrow && styles.titleNarrow]}>
              Encontrá tu foco.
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
                <Text style={styles.primaryText}>{focusCta}</Text>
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

          <HomeTimerCard pomodoro={pomodoro} wide={wideHero} />
        </View>

        <View style={[styles.bottomRow, narrow && styles.bottomRowNarrow]}>
          <DailyStreakCard narrow={narrow} />

          <View style={[styles.rainMeta, narrow && styles.rainMetaNarrow]}>
            {!narrow ? (
              <Text style={styles.rainMetaText}>{backgroundLabel}</Text>
            ) : null}
            <View style={styles.rainMetaRow}>
              <View style={styles.dots}>
                {Array.from({ length: sceneCount }, (_, dot) => (
                  <View
                    key={dot}
                    style={[styles.dot, dot === sceneIndex && styles.dotActive]}
                  />
                ))}
              </View>
              <BackgroundToggle
                mode={config.mode}
                disabled={!backgroundReady}
                onDefault={handleDefaultBackground}
                onCustom={handleCustomBackground}
              />
            </View>
          </View>
        </View>
      </ScrollView>

      <AppBackgroundModal
        visible={backgroundModalOpen}
        onClose={() => setBackgroundModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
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
  topNarrow: {
    gap: 8,
  },
  date: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.62)',
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 0.5,
    marginTop: 4,
    textAlign: 'right',
  },
  heroRow: {
    alignItems: 'center',
    gap: 26,
  },
  hero: {
    width: '100%',
    maxWidth: 760,
    alignItems: 'center',
    gap: 14,
  },
  eyebrow: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
    textAlign: 'center',
    textShadowColor: 'rgba(2, 8, 16, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  title: {
    color: colors.onAccent,
    fontSize: 58,
    lineHeight: 62,
    fontWeight: '400',
    letterSpacing: -1.8,
    textAlign: 'center',
    textShadowColor: 'rgba(2, 8, 16, 0.55)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 18,
  },
  titleNarrow: {
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1.1,
  },
  subtitle: {
    maxWidth: 560,
    color: 'rgba(255,255,255,0.82)',
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    textShadowColor: 'rgba(2, 8, 16, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  primary: {
    minHeight: 48,
    maxWidth: '100%',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.onAccent,
  },
  primaryText: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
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
    color: 'rgba(255,255,255,0.58)',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(2, 8, 16, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  rainMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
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
