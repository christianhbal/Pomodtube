import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors, radius } from '../theme';
import { BrandLogo } from './BrandLogo';

export type TabKey = 'main' | 'focus' | 'stats' | 'profile';

const TABS: { key: TabKey; label: string; short: string }[] = [
  { key: 'main', label: 'Main', short: 'Inicio' },
  { key: 'focus', label: 'Complete Focus', short: 'Focus' },
  { key: 'stats', label: 'Estadísticas', short: 'Stats' },
  { key: 'profile', label: 'Perfil', short: 'Perfil' },
];

type Props = {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  email?: string;
  displayName?: string;
  authenticated: boolean;
};

function initials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'F';
  return clean.slice(0, 1).toUpperCase();
}

function NavGlyph({ tab, color }: { tab: TabKey; color: string }) {
  if (tab === 'main') {
    return (
      <View style={styles.glyph}>
        <View style={[styles.homeRoof, { borderColor: color }]} />
        <View style={[styles.homeBase, { borderColor: color }]} />
      </View>
    );
  }

  if (tab === 'focus') {
    return (
      <View style={styles.glyph}>
        <View style={[styles.timerRing, { borderColor: color }]}>
          <View style={[styles.timerDot, { backgroundColor: color }]} />
        </View>
        <View style={[styles.timerNub, { backgroundColor: color }]} />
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

export function NavRail({
  active,
  onChange,
  email,
  displayName,
  authenticated,
}: Props) {
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const cleanName = displayName?.trim();
  const label = cleanName || email || 'Mi cuenta';
  const secondary = authenticated
    ? cleanName && email
      ? email
      : 'Cuenta Focora'
    : 'Creá tu cuenta';

  return (
    <View style={[styles.rail, wide ? styles.railWide : styles.railCompact]}>
      <View style={[styles.brand, !wide && styles.brandCompact]}>
        <BrandLogo compact={!wide} size={wide ? 34 : 32} />
      </View>

      <View style={styles.nav}>
        {TABS.map((tab) => {
          const selected = tab.key === active;

          return (
            <Pressable
              key={tab.key}
              onPress={() => onChange(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={tab.short}
              style={({ pressed }) => [
                styles.item,
                !wide && styles.itemCompact,
                selected && styles.itemActive,
                pressed && styles.itemPressed,
              ]}
            >
              <NavGlyph
                tab={tab.key}
                color={selected ? colors.focus : colors.muted}
              />
              {wide ? (
                <Text
                  numberOfLines={1}
                  style={[styles.itemText, selected && styles.itemTextActive]}
                >
                  {tab.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={() => onChange('profile')}
        accessibilityRole="button"
        accessibilityLabel="Abrir perfil"
        style={({ pressed }) => [
          styles.account,
          !wide && styles.accountCompact,
          pressed && styles.itemPressed,
        ]}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {authenticated ? initials(label) : '?'}
          </Text>
        </View>

        {wide ? (
          <View style={styles.accountText}>
            <Text style={styles.accountName} numberOfLines={1}>
              {authenticated ? label : 'Entrar'}
            </Text>
            <Text style={styles.accountMail} numberOfLines={1}>
              {secondary}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingVertical: 14,
    justifyContent: 'space-between',
  },
  railWide: {
    width: 220,
    paddingHorizontal: 14,
  },
  railCompact: {
    width: 68,
    paddingHorizontal: 8,
  },
  brand: {
    paddingHorizontal: 6,
    paddingBottom: 18,
  },
  brandCompact: {
    alignItems: 'center',
    paddingHorizontal: 0,
  },
  nav: {
    flex: 1,
    gap: 6,
    paddingTop: 4,
  },
  item: {
    minHeight: 46,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  itemCompact: {
    justifyContent: 'center',
    paddingHorizontal: 0,
    minHeight: 48,
  },
  itemActive: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
  },
  itemPressed: {
    opacity: 0.72,
  },
  itemText: {
    flex: 1,
    color: colors.muted,
    fontSize: 13,
    fontWeight: '500',
  },
  itemTextActive: {
    color: colors.focus,
    fontWeight: '600',
  },
  glyph: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeRoof: {
    position: 'absolute',
    top: 3,
    width: 12,
    height: 12,
    borderLeftWidth: 1.7,
    borderTopWidth: 1.7,
    transform: [{ rotate: '45deg' }],
  },
  homeBase: {
    position: 'absolute',
    bottom: 2,
    width: 11,
    height: 9,
    borderWidth: 1.7,
    borderTopWidth: 0,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  timerRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  timerNub: {
    position: 'absolute',
    top: 1,
    width: 4,
    height: 1.7,
    borderRadius: 1,
  },
  bars: {
    height: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
  head: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.7,
    marginTop: 1,
  },
  shoulders: {
    width: 14,
    height: 7,
    borderWidth: 1.7,
    borderBottomWidth: 0,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    marginTop: 2,
  },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  accountCompact: {
    justifyContent: 'center',
    paddingHorizontal: 0,
    paddingVertical: 8,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.focus,
  },
  avatarText: {
    color: colors.onAccent,
    fontSize: 13,
    fontWeight: '600',
  },
  accountText: {
    flex: 1,
    minWidth: 0,
  },
  accountName: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '500',
  },
  accountMail: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 1,
  },
});
