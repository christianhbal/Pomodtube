import { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusBackground } from '../hooks/useFocusBackground';
import { PHASES, type PomodoroApi } from '../hooks/usePomodoro';
import { glass, radius } from '../theme';
import { FocusBackgroundControl } from './FocusBackgroundControl';

function format(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

type Props = { pomodoro: PomodoroApi };

export function TimerPane({ pomodoro }: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const background = useFocusBackground();

  const {
    mode,
    setMode,
    phase,
    remaining,
    progress,
    running,
    completed,
    cycle,
    cycleSize,
    toggle,
    reset,
    skip,
    tryhard,
  } = pomodoro;

  const free = mode === 'tryhard';
  const accent = free
    ? glass.accentSoft
    : phase === 'focus'
      ? glass.accent
      : phase === 'short'
        ? glass.mint
        : glass.accentSoft;
  const accentStrong = free
    ? '#5A7FC0'
    : phase === 'focus'
      ? glass.accentStrong
      : phase === 'short'
        ? glass.mintStrong
        : '#5A7FC0';
  const shown = free ? tryhard.elapsed : remaining;
  const idle = free && !tryhard.running && tryhard.elapsed === 0;

  // La foto acompaña solo una sesión de foco ya iniciada. En Focus se ve
  // mientras corre: al pausar se oculta. En Pomodoro también se ve en pausa.
  const backgroundActive = free
    ? tryhard.running
    : phase === 'focus' && (running || progress > 0);
  const backgroundUri = backgroundActive ? background.image : null;
  const showBackground = Boolean(backgroundUri);

  // El tiempo ocupa el panel completo: crece con el espacio disponible.
  const timeSize =
    size.width === 0
      ? 76
      : Math.max(56, Math.min(size.width * 0.26, size.height * 0.22, 160));

  const primaryLabel = free
    ? tryhard.running
      ? 'Pausar'
      : tryhard.elapsed > 0
        ? 'Reanudar'
        : 'Empezar'
    : running
      ? 'Pausar'
      : 'Empezar';

  return (
    <View
      style={styles.container}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {backgroundUri ? (
        <View
          style={styles.background}
          pointerEvents="none"
          accessible={false}
          nativeID="focus-background"
        >
          <Image
            source={{ uri: backgroundUri }}
            style={styles.backgroundImage}
            resizeMode="cover"
            accessible={false}
          />
          <View style={styles.backgroundShade} />
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.main}>
        <View style={styles.header}>
          <View style={styles.side}>
            <View style={[styles.dot, { backgroundColor: accent }]} />
            <Text style={[styles.phaseLabel, showBackground && styles.textOnPhoto]} numberOfLines={1}>
              {free ? 'Focus' : PHASES[phase].label}
            </Text>
          </View>

          <View style={styles.segmented}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: !free }}
              onPress={() => setMode('pomodoro')}
              style={[styles.segment, !free && styles.segmentActive]}
            >
              <Text
                style={[styles.segmentText, !free && styles.segmentTextActive]}
              >
                Pomodoro
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: free }}
              onPress={() => setMode('tryhard')}
              style={[styles.segment, free && styles.segmentActive]}
            >
              <Text
                style={[styles.segmentText, free && styles.segmentTextActive]}
              >
                Focus
              </Text>
            </Pressable>
          </View>

          <View style={[styles.side, styles.sideRight]}>
            {!free ? (
              <Text style={[styles.sessionText, showBackground && styles.textOnPhoto]} numberOfLines={1}>
                {completed} {completed === 1 ? 'sesión' : 'sesiones'}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.center}>
          <Text
            style={[
              styles.time,
              { color: accent, fontSize: timeSize },
              showBackground ? styles.timeOnPhoto : null,
            ]}
            accessibilityRole="timer"
            accessibilityLabel={
              free ? `Han pasado ${format(shown)}` : `Quedan ${format(shown)}`
            }
            numberOfLines={1}
          >
            {format(shown)}
          </Text>

          {free ? (
            <Text style={[styles.hint, showBackground && styles.textOnPhoto]}>
              Corre hasta que lo detengas
            </Text>
          ) : (
            <>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${Math.round(progress * 100)}%`,
                      backgroundColor: accent,
                    },
                  ]}
                />
              </View>

              <Text style={[styles.cycleText, showBackground && styles.textOnPhoto]}>
                Ciclo {cycle} de {cycleSize}
              </Text>
            </>
          )}
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={
            free ? (tryhard.running ? tryhard.pause : tryhard.start) : toggle
          }
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primary,
            { backgroundColor: accentStrong, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.primaryText}>{primaryLabel}</Text>
        </Pressable>

        <View style={styles.secondaryRow}>
          {free ? (
            <>
              <Pressable
                onPress={tryhard.discard}
                disabled={idle}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.secondary,
                  idle && styles.secondaryDisabled,
                  pressed && styles.secondaryPressed,
                ]}
              >
                <Text style={styles.secondaryText}>Descartar</Text>
              </Pressable>

              <Pressable
                onPress={tryhard.stop}
                disabled={idle}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.secondary,
                  idle && styles.secondaryDisabled,
                  pressed && styles.secondaryPressed,
                ]}
              >
                <Text style={styles.secondaryText}>Detener y guardar</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                onPress={reset}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.secondary,
                  pressed && styles.secondaryPressed,
                ]}
              >
                <Text style={styles.secondaryText}>Reiniciar</Text>
              </Pressable>

              <Pressable
                onPress={skip}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.secondary,
                  pressed && styles.secondaryPressed,
                ]}
              >
                <Text style={styles.secondaryText}>Saltar</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
      </ScrollView>

      {background.ready ? (
        <FocusBackgroundControl
          image={background.image}
          onSave={background.save}
          onRemove={background.clear}
          error={background.error}
          compact={size.width > 0 && size.width < 660}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: glass.panel,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: glass.shadow,
    shadowOpacity: 0.26,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  background: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
    opacity: 0.55,
  },
  backgroundShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(7, 16, 28, 0.42)',
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 16,
  },
  main: {
    flex: 1,
    gap: 18,
  },
  segmented: {
    flexDirection: 'row',
    padding: 2,
    gap: 2,
    borderRadius: radius.pill,
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.borderSoft,
  },
  segment: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  segmentActive: {
    backgroundColor: glass.fieldStrong,
    borderWidth: 1,
    borderColor: glass.border,
  },
  segmentText: {
    color: glass.muted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  segmentTextActive: {
    color: glass.text,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  side: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sideRight: {
    justifyContent: 'flex-end',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  phaseLabel: {
    flexShrink: 1,
    color: glass.textSoft,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  sessionText: {
    flexShrink: 1,
    color: glass.muted,
    fontSize: 11,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  time: {
    fontWeight: '200',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  timeOnPhoto: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.72)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 14,
  },
  textOnPhoto: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.72)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  hint: {
    color: glass.muted,
    fontSize: 12,
  },
  track: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  cycleText: {
    color: glass.muted,
    fontSize: 12,
  },
  actions: {
    gap: 10,
  },
  primary: {
    height: 54,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondary: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: glass.border,
  },
  secondaryPressed: {
    backgroundColor: glass.fieldStrong,
  },
  secondaryDisabled: {
    opacity: 0.45,
  },
  secondaryText: {
    color: glass.text,
    fontSize: 14,
    fontWeight: '500',
  },
});
