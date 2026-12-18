import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { PomodoroApi } from '../hooks/usePomodoro';
import { glass } from '../theme';
import { AuthPanel } from './AuthPanel';
import { useAuth } from './AuthProvider';
import { GoalsPanel } from './GoalsPanel';
import { NAV_GUTTER } from './NavRail';
import { StatsPane } from './StatsPane';
import { TimerPane } from './TimerPane';
import { YouTubePane } from './YouTubePane';

type Props = {
  pomodoro: PomodoroApi;
};

export function FocusScreen({ pomodoro }: Props) {
  const auth = useAuth();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const narrow = width < 760;
  const anonymousPortrait = !landscape && auth.status === 'anonymous';

  const header = (
    <View style={[styles.header, narrow && styles.headerNarrow]}>
      <View style={styles.headerText}>
        <Text style={styles.eyebrow}>Complete Focus + YouTube</Text>
        <Text style={[styles.title, narrow && styles.titleNarrow]}>
          Tu espacio de trabajo completo
        </Text>
      </View>
      {!narrow ? (
        <Text style={styles.hint}>
          Video, objetivos, estadísticas y temporizador en un solo lugar.
        </Text>
      ) : null}
    </View>
  );

  // En vertical la versión completa se recorre como una página: así el video,
  // las estadísticas, los objetivos y el timer tienen altura usable en celular.
  if (!landscape && auth.status === 'authenticated') {
    return (
      <View
        style={[
          styles.screen,
          { paddingLeft: narrow ? NAV_GUTTER.narrow : NAV_GUTTER.wide },
        ]}
      >
        {header}
        <ScrollView
          style={styles.portraitScroll}
          contentContainerStyle={styles.portraitContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.portraitVideo}>
            <YouTubePane />
          </View>
          <View style={styles.dividerHorizontal} />
          <View style={styles.portraitStats}>
            <StatsPane />
          </View>
          <View style={styles.dividerHorizontal} />
          <View style={styles.portraitGoals}>
            <GoalsPanel />
          </View>
          <View style={styles.dividerHorizontal} />
          <View style={styles.portraitTimer}>
            <TimerPane pomodoro={pomodoro} />
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.screen,
        { paddingLeft: narrow ? NAV_GUTTER.narrow : NAV_GUTTER.wide },
      ]}
    >
      {header}

      <View style={[styles.split, { flexDirection: landscape ? 'row' : 'column' }]}>
        <View
          style={
            landscape
              ? styles.leftColumn
              : [
                  styles.topSection,
                  anonymousPortrait && styles.topSectionAnonymous,
                ]
          }
        >
          {auth.status === 'loading' ? (
            <View style={styles.loading}>
              <ActivityIndicator color={glass.accent} />
            </View>
          ) : auth.status === 'anonymous' ? (
            <AuthPanel />
          ) : (
            <>
              <View
                style={
                  landscape
                    ? styles.videoPaneLandscape
                    : styles.videoPanePortrait
                }
              >
                <YouTubePane />
              </View>

              <View style={styles.dividerHorizontal} />

              <View
                style={
                  landscape
                    ? styles.statsPaneLandscape
                    : styles.statsPanePortrait
                }
              >
                <StatsPane />
              </View>
            </>
          )}
        </View>

        <View
          style={landscape ? styles.dividerVertical : styles.dividerHorizontal}
        />

        <View
          style={
            landscape
              ? styles.timerPaneLandscape
              : [
                  styles.timerPanePortrait,
                  anonymousPortrait && styles.timerPaneAnonymous,
                ]
          }
        >
          {auth.status === 'authenticated' ? (
            <View style={landscape ? styles.goalsLandscape : styles.goalsPortrait}>
              <GoalsPanel />
            </View>
          ) : null}

          {auth.status === 'authenticated' ? (
            <View style={styles.dividerHorizontal} />
          ) : null}

          <View style={styles.timerArea}>
            <TimerPane pomodoro={pomodoro} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 20,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: glass.borderSoft,
    backgroundColor: 'transparent',
  },
  headerNarrow: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
  },
  headerText: {
    gap: 2,
  },
  eyebrow: {
    color: glass.accent,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  title: {
    color: glass.text,
    fontSize: 22,
    fontWeight: '500',
    letterSpacing: -0.4,
  },
  titleNarrow: {
    fontSize: 17,
  },
  hint: {
    color: glass.muted,
    fontSize: 11,
    maxWidth: 360,
    textAlign: 'right',
  },
  split: {
    flex: 1,
  },
  portraitScroll: {
    flex: 1,
  },
  portraitContent: {
    paddingBottom: 18,
  },
  portraitVideo: {
    height: 360,
  },
  portraitStats: {
    height: 250,
  },
  portraitGoals: {
    height: 280,
  },
  portraitTimer: {
    height: 470,
  },
  leftColumn: {
    flex: 0.45,
    flexDirection: 'column',
    backgroundColor: 'transparent',
  },
  topSection: {
    flex: 0.4,
    flexDirection: 'column',
    backgroundColor: 'transparent',
  },
  topSectionAnonymous: {
    flex: 0.56,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPaneLandscape: {
    flex: 0.62,
    minHeight: 0,
  },
  videoPanePortrait: {
    flex: 1,
    minHeight: 0,
  },
  statsPaneLandscape: {
    flex: 0.38,
    minHeight: 132,
    maxHeight: 320,
  },
  statsPanePortrait: {
    flex: 0.4,
    minHeight: 150,
    maxHeight: 220,
  },
  timerPaneLandscape: {
    flex: 0.55,
    flexDirection: 'column',
    backgroundColor: 'transparent',
  },
  timerPanePortrait: {
    flex: 0.6,
    flexDirection: 'column',
    backgroundColor: 'transparent',
  },
  timerPaneAnonymous: {
    flex: 0.44,
  },
  goalsLandscape: {
    flex: 0.34,
    minHeight: 248,
    maxHeight: 300,
  },
  goalsPortrait: {
    flex: 0.32,
    minHeight: 260,
    maxHeight: 300,
  },
  timerArea: {
    flex: 1,
    minHeight: 0,
    padding: 8,
  },
  dividerVertical: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: glass.borderSoft,
  },
  dividerHorizontal: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: glass.borderSoft,
  },
});
