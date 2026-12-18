import { useState } from 'react';
import {
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

type Props = {
  value: number;
  onChange: (value: number) => void;
  accent: string;
  label: string;
  disabled?: boolean;
};

/** Control de volumen táctil, sin dependencias nativas extra. */
export function VolumeSlider({
  value,
  onChange,
  accent,
  label,
  disabled = false,
}: Props) {
  const [trackWidth, setTrackWidth] = useState(0);

  const handleLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  };

  const handlePointer = (event: GestureResponderEvent) => {
    if (disabled || trackWidth <= 0) return;
    const ratio = event.nativeEvent.locationX / trackWidth;
    const clamped = Math.min(1, Math.max(0, ratio));
    onChange(Math.round(clamped * 100) / 100);
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') {
      onChange(Math.min(1, Math.round((value + 0.1) * 10) / 10));
    } else if (event.nativeEvent.actionName === 'decrement') {
      onChange(Math.max(0, Math.round((value - 0.1) * 10) / 10));
    }
  };

  const percent = Math.round(value * 100);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={handleAccessibilityAction}
      onLayout={handleLayout}
      onStartShouldSetResponder={() => !disabled}
      onMoveShouldSetResponder={() => !disabled}
      onResponderGrant={handlePointer}
      onResponderMove={handlePointer}
      style={[styles.hitArea, disabled && styles.disabled]}
    >
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${percent}%`, backgroundColor: accent },
          ]}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          { left: `${percent}%`, borderColor: accent },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hitArea: {
    height: 28,
    justifyContent: 'center',
    marginHorizontal: 2,
  },
  disabled: {
    opacity: 0.45,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    top: 7,
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
    borderWidth: 2,
    backgroundColor: '#F6FAFF',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
});
