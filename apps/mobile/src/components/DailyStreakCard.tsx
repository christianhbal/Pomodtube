import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useDailyStreak } from '../hooks/useDailyStreak';
import { glass } from '../theme';
import { StreakInfoModal } from './StreakInfoModal';

const FLAME = require('../../assets/flame.png');

type Props = {
  narrow?: boolean;
};

/** Widget de abajo a la izquierda en Home: racha diaria de sesiones de foco. */
export function DailyStreakCard({ narrow = false }: Props) {
  const { count, activeToday } = useDailyStreak();
  const [infoOpen, setInfoOpen] = useState(false);

  const title =
    count === 0
      ? 'Empezá tu racha'
      : count === 1
        ? '1 día de racha'
        : `${count} días seguidos`;
  const hint =
    count === 0
      ? 'Estudiá 25 minutos hoy para empezar.'
      : activeToday
        ? 'Hoy ya cuenta. Seguí así.'
        : 'Estudiá 25 minutos hoy para no cortarla.';

  return (
    <>
      <View style={[styles.card, narrow && styles.cardNarrow]}>
        <View style={[styles.tile, activeToday && styles.tileActive]}>
          <Image
            source={FLAME}
            style={[
              styles.flame,
              {
                tintColor: activeToday
                  ? '#86E3A1'
                  : 'rgba(255,255,255,0.66)',
              },
            ]}
            resizeMode="contain"
          />
        </View>

        <View style={styles.text}>
          <Text style={styles.eyebrow}>Racha diaria</Text>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.hint}>{hint}</Text>
        </View>

        <Pressable
          onPress={() => setInfoOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Información sobre la racha diaria"
          hitSlop={10}
          style={({ pressed }) => [
            styles.infoButton,
            pressed && styles.infoPressed,
          ]}
        >
          <Text style={styles.infoText}>i</Text>
        </Pressable>
      </View>

      <StreakInfoModal
        visible={infoOpen}
        onClose={() => setInfoOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 300,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(7, 16, 28, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    shadowColor: '#000000',
    shadowOpacity: 0.32,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  cardNarrow: {
    width: '100%',
  },
  tile: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  tileActive: {
    backgroundColor: 'rgba(62, 156, 143, 0.18)',
    borderColor: 'rgba(134, 227, 161, 0.30)',
  },
  flame: {
    width: 27,
    height: 27,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  eyebrow: {
    color: 'rgba(255,255,255,0.52)',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  hint: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 11,
    lineHeight: 15,
  },
  infoButton: {
    width: 26,
    height: 26,
    flexShrink: 0,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass.field,
    borderWidth: 1,
    borderColor: 'rgba(156, 203, 255, 0.34)',
  },
  infoPressed: {
    opacity: 0.7,
  },
  infoText: {
    color: glass.accent,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 15,
  },
});
