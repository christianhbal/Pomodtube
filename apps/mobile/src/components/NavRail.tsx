import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors } from '../theme';

export type TabKey = 'main' | 'focus' | 'stats' | 'profile';

/** Espacio libre a la izquierda para que el contenido no quede bajo la píldora. */
export const NAV_GUTTER = {
  wide: 92,
  narrow: 68,
} as const;

const TABS: { key: TabKey; label: string }[] = [
  { key: 'main', label: 'Main' },
  { key: 'focus', label: 'Complete Focus' },
  { key: 'stats', label: 'Estadísticas' },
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
        <View style={styles.grid}>
          {[0, 1, 2, 3].map((cell) => (
            <View
              key={cell}
              style={[styles.gridCell, { borderColor: color }]}
            />
          ))}
        </View>
      </View>
    );
  }

  if (tab === 'focus') {
    return (
      <View style={styles.glyph}>
        <View style={[styles.clockRing, { borderColor: color }]}>
          <View style={[styles.clockMinute, { backgroundColor: color }]} />
          <View style={[styles.clockHour, { backgroundColor: color }]} />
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
                  color={selected ? '#FFFFFF' : 'rgba(227,238,249,0.62)'}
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
  grid: {
    width: 15,
    height: 15,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
  },
  gridCell: {
    width: 6.2,
    height: 6.2,
    borderWidth: 1.5,
    borderRadius: 1.8,
  },
  clockRing: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockMinute: {
    position: 'absolute',
    width: 1.6,
    height: 5,
    borderRadius: 1,
    top: 2.4,
  },
  clockHour: {
    position: 'absolute',
    width: 4.6,
    height: 1.6,
    borderRadius: 1,
    right: 2.4,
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
