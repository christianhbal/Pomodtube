import { StyleSheet, Text, View } from 'react-native';
import { getDailyQuote, todayLabel } from '../lib/dailyQuote';

type Props = {
  compact?: boolean;
};

/** Frase del día arriba a la derecha (precargada, rota por fecha). */
export function DailyQuote({ compact = false }: Props) {
  const quote = getDailyQuote();
  const meta = compact
    ? 'Frase del día'
    : `${todayLabel()} · Frase del día`;

  return (
    <View style={[styles.wrap, compact ? styles.compact : styles.wide]}>
      <Text style={styles.meta}>{meta}</Text>
      <Text style={[styles.text, compact && styles.textCompact]}>
        “{quote.text}”
      </Text>
      <Text style={styles.author}>— {quote.author}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexShrink: 1,
    gap: 4,
  },
  wide: {
    maxWidth: 410,
    alignItems: 'flex-end',
  },
  compact: {
    width: '100%',
    alignItems: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(7, 16, 28, 0.44)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  meta: {
    color: 'rgba(255,255,255,0.56)',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.35,
    textTransform: 'uppercase',
  },
  text: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'right',
  },
  textCompact: {
    textAlign: 'left',
  },
  author: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
    letterSpacing: 0.2,
  },
});
