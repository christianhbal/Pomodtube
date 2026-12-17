import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

type Props = {
  compact?: boolean;
  onDark?: boolean;
  size?: number;
};

/**
 * Marca de Focora: un anillo de enfoque con un play adentro.
 * Se arma con Views para que quede nítida en web y mobile sin assets extra.
 */
export function BrandLogo({ compact = false, onDark = false, size = 36 }: Props) {
  const ringSize = size * 0.54;
  const triangleHeight = size * 0.15;
  const triangleWidth = size * 0.22;

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.mark,
          {
            width: size,
            height: size,
            borderRadius: size * 0.3,
            backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : colors.focus,
            borderColor: onDark ? 'rgba(255,255,255,0.35)' : colors.focus,
          },
        ]}
      >
        <View
          style={[
            styles.ring,
            {
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
              borderColor: colors.onAccent,
            },
          ]}
        >
          <View
            style={[
              styles.play,
              {
                borderTopWidth: triangleHeight,
                borderBottomWidth: triangleHeight,
                borderLeftWidth: triangleWidth,
                borderTopColor: 'transparent',
                borderBottomColor: 'transparent',
                borderLeftColor: colors.onAccent,
                marginLeft: size * 0.04,
              },
            ]}
          />
        </View>

        <View
          style={[
            styles.spark,
            {
              width: size * 0.18,
              height: size * 0.18,
              borderRadius: size * 0.09,
              backgroundColor: colors.short,
              borderColor: onDark ? 'rgba(10,20,32,0.7)' : colors.surface,
              top: -size * 0.06,
              right: -size * 0.06,
            },
          ]}
        />
      </View>

      {!compact ? (
        <Text
          style={[
            styles.word,
            {
              color: onDark ? colors.onAccent : colors.text,
              fontSize: size * 0.56,
            },
          ]}
        >
          focora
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
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'visible',
  },
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.2,
  },
  play: {
    width: 0,
    height: 0,
  },
  spark: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  word: {
    fontWeight: '600',
    letterSpacing: -0.7,
  },
});
