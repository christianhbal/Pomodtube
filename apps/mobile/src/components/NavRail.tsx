import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors } from '../theme';

export type TabKey = 'main' | 'focus' | 'stats' | 'sounds' | 'profile';

/** Espacio libre a la izquierda para que el contenido no quede bajo la píldora. */
export const NAV_GUTTER = {
  wide: 92,
  narrow: 68,
} as const;

const TABS: { key: TabKey; label: string }[] = [
  { key: 'main', label: 'Home' },
  { key: 'focus', label: 'Complete Focus + YouTube' },
  { key: 'stats', label: 'Estadísticas' },
  { key: 'sounds', label: 'Sonidos' },
  { key: 'profile', label: 'Perfil' },
];

type Props = {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  authenticated: boolean;
};

function NavGlyph({ tab, color }: { tab: TabKey; color: string }) {
  if (tab === 'main') {
    return (
      <View style={styles.glyph}>
        <View style={styles.houseRoofClip}>
          <View style={[styles.houseRoof, { borderColor: color }]} />
        </View>
        <View style={[styles.houseBody, { borderColor: color }]} />
      </View>
    );
  }

  if (tab === 'focus') {
    return (
      <View style={styles.glyph}>
        <View style={[styles.videoFrame, { borderColor: color }]}>
          <View style={[styles.playTriangle, { borderLeftColor: color }]} />
        </View>
        <View style={[styles.videoClock, { borderColor: color }]}>
          <View style={[styles.videoClockHand, { backgroundColor: color }]} />
        </View>
      </View>
    );
  }

  if (tab === 'stats') {
    return (
      <View style={styles.glyph}>
        <View style={styles.bars}>
          <View style={[styles.bar, { height: 7, backgroundColor: color }]} />
          <View style={[styles.bar, { height: 11, backgroundColor: color }]} />
          <View style={[styles.bar, { height: 15, backgroundColor: color }]} />
        </View>
      </View>
    );
  }

  if (tab === 'sounds') {
    return (
      <View style={styles.glyph}>
        <View style={[styles.speakerBox, { backgroundColor: color }]} />
        <View style={[styles.speakerCone, { borderRightColor: color }]} />
        <View
          style={[
            styles.soundWave,
            styles.soundWaveInner,
            { borderTopColor: color, borderRightColor: color },
          ]}
        />
        <View
          style={[
            styles.soundWave,
            styles.soundWaveOuter,
            { borderTopColor: color, borderRightColor: color },
          ]}
        />
      </View>
    );
  }

  return (
    <View style={styles.glyph}>
      <View style={[styles.head, { borderColor: color }]} />
      <View style={[styles.shoulders, { borderColor: color }]} />
    </View>
  );
}

export function NavRail({ active, onChange, authenticated }: Props) {
  const { width } = useWindowDimensions();
  const narrow = width < 760;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingLeft: narrow ? 10 : 18 }]}
    >
      <View
        style={[styles.pill, narrow ? styles.pillNarrow : styles.pillWide]}
      >
        {TABS.map((tab) => {
          const selected = tab.key === active;

          return (
            <View key={tab.key} style={styles.itemSlot}>
              {tab.key === 'profile' ? <View style={styles.divider} /> : null}

              <Pressable
                onPress={() => onChange(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={tab.label}
                style={({ pressed }) => [
                  styles.item,
                  narrow && styles.itemNarrow,
                  selected && styles.itemActive,
                  pressed && styles.itemPressed,
                ]}
              >
                <NavGlyph
                  tab={tab.key}
                  color={selected ? '#FFFFFF' : 'rgba(227,238,249,0.82)'}
                />

                {tab.key === 'profile' && authenticated ? (
                  <View style={styles.authDot} />
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    zIndex: 50,
    elevation: 20,
  },
  pill: {
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 30,
    backgroundColor: 'rgba(6, 11, 18, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.11)',
    shadowColor: '#000000',
    shadowOpacity: 0.42,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  pillWide: {
    width: 56,
    paddingHorizontal: 7,
  },
  pillNarrow: {
    width: 46,
    paddingHorizontal: 5,
  },
  itemSlot: {
    alignItems: 'center',
  },
  divider: {
    width: 22,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: 5,
  },
  item: {
    width: 40,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemNarrow: {
    width: 34,
    height: 38,
    borderRadius: 18,
  },
  itemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  itemPressed: {
    opacity: 0.7,
  },
  glyph: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  houseRoofClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 20,
    height: 10,
    overflow: 'hidden',
  },
  houseRoof: {
    position: 'absolute',
    top: 4.5,
    left: 4.5,
    width: 11,
    height: 11,
    borderTopWidth: 1.7,
    borderLeftWidth: 1.7,
    borderTopLeftRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  houseBody: {
    position: 'absolute',
    top: 8.8,
    left: 3.4,
    width: 13.2,
    height: 9.4,
    borderLeftWidth: 1.7,
    borderRightWidth: 1.7,
    borderBottomWidth: 1.7,
    borderBottomLeftRadius: 2.2,
    borderBottomRightRadius: 2.2,
  },
  videoFrame: {
    width: 19,
    height: 14,
    marginTop: -2.4,
    marginLeft: -1.2,
    borderWidth: 1.6,
    borderRadius: 4.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playTriangle: {
    width: 0,
    height: 0,
    marginLeft: 1.6,
    borderTopWidth: 3.2,
    borderBottomWidth: 3.2,
    borderLeftWidth: 5.2,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  videoClock: {
    position: 'absolute',
    right: -0.5,
    bottom: 0.5,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B1420',
  },
  videoClockHand: {
    width: 1.3,
    height: 3,
    borderRadius: 1,
    marginTop: -0.6,
  },
  speakerBox: {
    position: 'absolute',
    left: 1.4,
    top: 7.1,
    width: 4,
    height: 5.8,
    borderRadius: 1.3,
  },
  speakerCone: {
    position: 'absolute',
    left: 4,
    top: 3.6,
    width: 0,
    height: 0,
    borderTopWidth: 5.8,
    borderBottomWidth: 5.8,
    borderRightWidth: 7.2,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  soundWave: {
    position: 'absolute',
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    transform: [{ rotate: '45deg' }],
  },
  soundWaveInner: {
    left: 9.7,
    top: 7.3,
    width: 4.2,
    height: 4.2,
    borderTopWidth: 1.7,
    borderRightWidth: 1.7,
    borderTopRightRadius: 2.4,
  },
  soundWaveOuter: {
    left: 9,
    top: 6,
    width: 6.8,
    height: 6.8,
    borderTopWidth: 1.7,
    borderRightWidth: 1.7,
    borderTopRightRadius: 3.6,
  },
  bars: {
    height: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  bar: {
    width: 3.2,
    borderRadius: 2,
  },
  head: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.6,
    marginTop: 1,
  },
  shoulders: {
    width: 14,
    height: 7,
    borderWidth: 1.6,
    borderBottomWidth: 0,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    marginTop: 2,
  },
  authDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.short,
    borderWidth: 1,
    borderColor: 'rgba(6, 11, 18, 0.9)',
  },
});
