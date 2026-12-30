import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { glass } from '../theme';
import type { AppBackgroundMode } from '../lib/appBackground';

const HALF_WIDTH = 35;

type Props = {
  mode: AppBackgroundMode;
  disabled?: boolean;
  onDefault: () => void;
  onCustom: () => void;
};

function RainGlyph({ active }: { active: boolean }) {
  const color = active ? '#EAF5FF' : 'rgba(227,238,249,0.68)';
  return (
    <View style={styles.rainGlyph}>
      <View style={[styles.cloud, { borderColor: color }]} />
      <View style={[styles.drop, styles.dropLeft, { backgroundColor: color }]} />
      <View style={[styles.drop, styles.dropMid, { backgroundColor: color }]} />
      <View style={[styles.drop, styles.dropRight, { backgroundColor: color }]} />
    </View>
  );
}

function PhotoGlyph({ active }: { active: boolean }) {
  const color = active ? '#EAF5FF' : 'rgba(227,238,249,0.68)';
  return (
    <View style={styles.photoGlyph}>
      <View style={styles.photoSun} />
      <View style={styles.photoHillBack} />
      <View style={styles.photoHill} />
      <View
        style={[
          styles.photoFrame,
          { borderColor: color, backgroundColor: 'rgba(156, 203, 255, 0.1)' },
        ]}
      />
    </View>
  );
}

/**
 * Selector desplegable de dos posiciones para el fondo de la app:
 * izquierda = lluvia por defecto, derecha = pedir fotos propias.
 */
export function BackgroundToggle({ mode, disabled, onDefault, onCustom }: Props) {
  const [slide] = useState(() => new Animated.Value(mode === 'custom' ? 1 : 0));
  const isDefault = mode === 'default';

  useEffect(() => {
    Animated.timing(slide, {
      toValue: mode === 'custom' ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [mode, slide]);

  const translateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [0, HALF_WIDTH],
  });

  return (
    <View
      style={[styles.pill, disabled && styles.disabled]}
      accessibilityRole="radiogroup"
      accessibilityLabel="Estilo del fondo"
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.indicator, { transform: [{ translateX }] }]}
      />

      <Pressable
        onPress={onDefault}
        disabled={disabled}
        accessibilityRole="radio"
        accessibilityState={{ selected: isDefault, disabled }}
        accessibilityLabel="Fondo por defecto: lluvia"
        style={({ pressed }) => [styles.side, pressed && styles.pressed]}
      >
        <RainGlyph active={isDefault} />
      </Pressable>

      <Pressable
        onPress={onCustom}
        disabled={disabled}
        accessibilityRole="radio"
        accessibilityState={{ selected: !isDefault, disabled }}
        accessibilityLabel="Elegir fotos propias para el fondo"
        style={({ pressed }) => [styles.side, pressed && styles.pressed]}
      >
        <PhotoGlyph active={!isDefault} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    width: HALF_WIDTH * 2 + 6,
    height: 36,
    padding: 3,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: glass.borderStrong,
    backgroundColor: 'rgba(7, 16, 28, 0.7)',
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  indicator: {
    position: 'absolute',
    left: 3,
    top: 3,
    width: HALF_WIDTH,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(156, 203, 255, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(156, 203, 255, 0.55)',
  },
  side: {
    width: HALF_WIDTH,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.5,
  },
  rainGlyph: {
    width: 18,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cloud: {
    position: 'absolute',
    top: 1,
    left: 2,
    width: 13,
    height: 7,
    borderWidth: 1.4,
    borderBottomWidth: 0,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  drop: {
    position: 'absolute',
    bottom: 0.5,
    width: 1.7,
    height: 4,
    borderRadius: 1,
    transform: [{ rotate: '12deg' }],
  },
  dropLeft: { left: 4 },
  dropMid: { left: 8.5 },
  dropRight: { right: 3.5 },
  photoGlyph: {
    width: 18,
    height: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoFrame: {
    position: 'absolute',
    left: 0.5,
    top: 0.5,
    width: 17,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.4,
    overflow: 'hidden',
  },
  photoSun: {
    position: 'absolute',
    top: 2.5,
    right: 2.8,
    width: 2.8,
    height: 2.8,
    borderRadius: 1.4,
    backgroundColor: '#CBE4FF',
  },
  photoHillBack: {
    position: 'absolute',
    left: 1.5,
    bottom: -0.5,
    width: 0,
    height: 0,
    borderLeftWidth: 5.5,
    borderRightWidth: 5.5,
    borderBottomWidth: 5.8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'rgba(156, 203, 255, 0.45)',
  },
  photoHill: {
    position: 'absolute',
    left: 5.5,
    bottom: -0.5,
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderBottomWidth: 4.6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#A9D5FF',
  },
});
