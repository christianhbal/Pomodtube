import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PHASES, type PomodoroApi } from '../hooks/usePomodoro';
import { colors, radius } from '../theme';

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

type Props = {
  pomodoro: PomodoroApi;
  wide: boolean;
  onOpenFocus: () => void;
};

/**
 * Pomodoro y Focus funcionales en Home. Usan el mismo motor compartido que
 * Complete Focus, así que el tiempo sigue corriendo al cambiar de pestaña.
 */
export function HomeTimerCard({ pomodoro, wide, onOpenFocus }: Props) {
  const {
    mode,
    setMode,
    phase,
    remaining,
    total,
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
  const shown = free ? tryhard.elapsed : remaining;
  const idle = free && !tryhard.running && tryhard.elapsed === 0;

  const accent = free
    ? '#B9CDF8'
    : phase === 'focus'
      ? '#9CCBFF'
      : phase === 'short'
        ? '#82E0D2'
        : '#B9CDF8';
  const accentStrong = free ? colors.long : colors[phase];

  const primaryLabel = free
    ? tryhard.running
      ? 'Pausar'
      : tryhard.elapsed > 0
        ? 'Reanudar'
        : 'Empezar'
    : running
      ? 'Pausar'
      : remaining < total
        ? 'Reanudar'
        : 'Empezar';

  const primaryPress = free
    ? tryhard.running
      ? tryhard.pause
      : tryhard.start
    : toggle;

  return (
    <View style={[styles.card, wide ? styles.cardWide : styles.cardStacked]}>
      <View style={styles.header}>
        <View style={styles.modeTag}>
          <View style={[styles.dot, { backgroundColor: accent }]} />
          <Text style={styles.modeLabel} numberOfLines={1}>
            {free ? 'Focus libre' : 'Pomodoro'}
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
      </View>

      <View style={styles.center}>
        <Text
          style={styles.time}
          accessibilityRole="timer"
          accessibilityLabel={
            free
              ? `Han pasado ${formatClock(shown)}`
              : `Quedan ${formatClock(shown)}`
          }
          numberOfLines={1}
        >
          {formatClock(shown)}
        </Text>

        {free ? (
          <Text style={styles.sub}>Corre hasta que lo detengas</Text>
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
            <Text style={styles.sub}>
              {PHASES[phase].label} · Ciclo {cycle} de {cycleSize}
            </Text>
          </>
        )}
      </View>

      <View style={styles.controls}>
        <Pressable
          onPress={primaryPress}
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

      <View style={styles.footer}>
        <Text style={styles.footerText} numberOfLines={1}>
          {free
            ? 'Sin límite de tiempo'
            : `${completed} ${completed === 1 ? 'sesión completada' : 'sesiones completadas'}`}
        </Text>
        <Pressable
          onPress={onOpenFocus}
          accessibilityRole="button"
          hitSlop={6}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text style={styles.footerLink}>Abrir completo + YouTube →</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 18,
    gap: 12,
    backgroundColor: 'rgba(7, 16, 28, 0.66)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    shadowColor: '#000000',
    shadowOpacity: 0.36,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  cardWide: {
    width: 390,
  },
  cardStacked: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'flex-start',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modeTag: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  modeLabel: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.75)',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  segmented: {
    flexDirection: 'row',
    padding: 2,
    gap: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  segment: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  segmentActive: {
    backgroundColor: 'rgba(255,255,255,0.17)',
  },
  segmentText: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  center: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  time: {
    color: '#F4F9FF',
    fontSize: 58,
    lineHeight: 64,
    fontWeight: '200',
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  track: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  sub: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 11,
    letterSpacing: 0.2,
  },
  controls: {
    gap: 8,
  },
  primary: {
    height: 46,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: colors.onAccent,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondary: {
    flex: 1,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
  },
  secondaryPressed: {
    backgroundColor: 'rgba(255,255,255,0.13)',
  },
  secondaryDisabled: {
    opacity: 0.42,
  },
  secondaryText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  footerText: {
    flexShrink: 1,
    color: 'rgba(255,255,255,0.48)',
    fontSize: 10,
  },
  footerLink: {
    color: '#A8D2FF',
    fontSize: 11,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});
