import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { glass } from '../theme';
import { AuthPanel } from './AuthPanel';
import { useAuth } from './AuthProvider';
import { NAV_GUTTER } from './NavRail';
import { StatsPane } from './StatsPane';

export function StatsScreen() {
  const auth = useAuth();
  const { width } = useWindowDimensions();
  const narrow = width < 760;
  const gutter = narrow ? NAV_GUTTER.narrow : NAV_GUTTER.wide;

  if (auth.status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={glass.accent} />
      </View>
    );
  }

  if (auth.status === 'anonymous') {
    return (
      <View style={[styles.authWrap, { paddingLeft: gutter }]}>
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
        {
          paddingLeft: narrow ? 70 : 24,
          paddingRight: narrow ? 14 : 24,
        },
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

      <View style={[styles.card, narrow && styles.cardNarrow]}>
        <StatsPane />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  authWrap: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingTop: 34,
    paddingBottom: 34,
    gap: 18,
    width: '100%',
    maxWidth: 828,
    alignSelf: 'center',
  },
  contentNarrow: {
    paddingTop: 16,
    paddingBottom: 24,
    gap: 12,
  },
  header: {
    gap: 4,
  },
  eyebrow: {
    color: glass.accent,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  title: {
    color: glass.text,
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.7,
  },
  titleNarrow: {
    fontSize: 24,
  },
  subtitle: {
    color: glass.muted,
    fontSize: 13,
    lineHeight: 19,
    maxWidth: 580,
  },
  card: {
    width: '100%',
    maxWidth: 780,
    height: 360,
    alignSelf: 'center',
  },
  cardNarrow: {
    height: 320,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
