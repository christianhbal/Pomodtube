import { Image, StyleSheet, Text, View } from 'react-native';
import { useDailyStreak } from '../hooks/useDailyStreak';

const FLAME = require('../../assets/flame.png');

type Props = {
  narrow?: boolean;
};

/** Widget de abajo a la izquierda en Home: racha diaria de sesiones de foco. */
export function DailyStreakCard({ narrow = false }: Props) {
  const { count, activeToday } = useDailyStreak();

  const title =
    count === 0
      ? 'Empezá una sesión'
      : count === 1
        ? '1 día de racha'
        : `${count} días seguidos`;
  const hint =
    count === 0
      ? 'Tu racha diaria empieza hoy.'
      : activeToday
        ? 'Hoy ya cuenta. Seguí así.'
        : 'Completá una sesión hoy para no cortarla.';

  return (
    <View
      style={[styles.card, narrow && styles.cardNarrow]}
      accessible
      accessibilityLabel={`Racha diaria: ${title}. ${hint}`}
    >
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
    </View>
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
});
