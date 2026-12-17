import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { colors, radius } from '../theme';
import { AuthPanel } from './AuthPanel';
import { useAuth } from './AuthProvider';
import { NAV_GUTTER } from './NavRail';
import { StatsPane } from './StatsPane';

export function StatsScreen() {
  const auth = useAuth();
  const { width } = useWindowDimensions();
  const narrow = width < 760;

  if (auth.status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.focus} />
      </View>
    );
  }

  if (auth.status === 'anonymous') {
    return (
      <View
        style={[
          styles.authWrap,
          { paddingLeft: narrow ? NAV_GUTTER.narrow : NAV_GUTTER.wide },
        ]}
      >
        <AuthPanel />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        narrow && styles.contentNarrow,
        { paddingLeft: narrow ? 70 : 104 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Estadísticas</Text>
        <Text style={[styles.title, narrow && styles.titleNarrow]}>
          Tu foco, en perspectiva.
        </Text>
        <Text style={styles.subtitle}>
          Sumá tus sesiones de foco por semana o por mes y mirá cómo evoluciona
          tu promedio diario.
        </Text>
      </View>

      <View style={styles.card}>
        <StatsPane />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  authWrap: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flexGrow: 1,
    padding: 24,
    gap: 16,
  },
  contentNarrow: {
    padding: 12,
    gap: 12,
  },
  header: {
    gap: 4,
    maxWidth: 720,
  },
  eyebrow: {
    color: colors.focus,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.7,
  },
  titleNarrow: {
    fontSize: 23,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    maxWidth: 580,
  },
  card: {
    flex: 1,
    minHeight: 320,
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
    borderRadius: radius.md,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
});
