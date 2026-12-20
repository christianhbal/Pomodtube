import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

const ICON = require('../../assets/icon.png');

type Props = {
  compact?: boolean;
  onDark?: boolean;
  size?: number;
  /** Escala del nombre respecto del icono (por defecto 0.56). */
  wordScale?: number;
};

/**
 * Marca principal de Pomodtube: el icono del reloj con lluvia + el nombre.
 * El icono vive en assets/icon.png (y el logo completo en logo.jpg).
 */
export function BrandLogo({
  compact = false,
  onDark = false,
  size = 36,
  wordScale = 0.56,
}: Props) {
  return (
    <View style={styles.row}>
      <Image
        source={ICON}
        accessibilityIgnoresInvertColors
        style={[
          styles.mark,
          {
            width: size,
            height: size,
            borderRadius: size * 0.27,
            borderColor: onDark
              ? 'rgba(255,255,255,0.30)'
              : 'rgba(31,42,55,0.12)',
          },
        ]}
        resizeMode="cover"
      />

      {!compact ? (
        <Text
          numberOfLines={1}
          style={[
            styles.word,
            {
              color: onDark ? colors.onAccent : colors.text,
              fontSize: size * wordScale,
            },
          ]}
        >
          Pomodtube
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mark: {
    borderWidth: 1,
    backgroundColor: '#152638',
    shadowColor: '#000000',
    shadowOpacity: 0.34,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  word: {
    flexShrink: 1,
    fontWeight: '600',
    letterSpacing: -0.7,
  },
});
