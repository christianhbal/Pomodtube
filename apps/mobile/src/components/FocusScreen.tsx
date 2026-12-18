import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { PomodoroApi } from '../hooks/usePomodoro';
import { colors } from '../theme';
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

  return (
    <View
      style={[
        styles.screen,
        { paddingLeft: narrow ? NAV_GUTTER.narrow : NAV_GUTTER.wide },
      ]}
    >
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

      <View style={[styles.split, { flexDirection: landscape ? 'row' : 'column' }]}>
        <View style={landscape ? styles.leftColumn : styles.topSection}>
          {auth.status === 'loading' ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.focus} />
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
          style={landscape ? styles.timerPaneLandscape : styles.timerPanePortrait}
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
    backgroundColor: colors.bg,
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
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  headerNarrow: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
  },
  headerText: {
    gap: 1,
  },
  eyebrow: {
    color: colors.focus,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '500',
    letterSpacing: -0.4,
  },
  titleNarrow: {
    fontSize: 17,
  },
  hint: {
    color: colors.muted,
    fontSize: 11,
  },
  split: {
    flex: 1,
  },
  leftColumn: {
    flex: 0.45,
    flexDirection: 'column',
    backgroundColor: colors.bg,
  },
  topSection: {
    flex: 0.4,
    flexDirection: 'column',
    backgroundColor: colors.bg,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  videoPaneLandscape: {
    flex: 0.62,
  },
  videoPanePortrait: {
    flex: 1,
  },
  statsPaneLandscape: {
    flex: 0.38,
    minHeight: 132,
    maxHeight: 320,
    backgroundColor: colors.bg,
  },
  statsPanePortrait: {
    flex: 0.4,
    minHeight: 150,
    maxHeight: 220,
    backgroundColor: colors.bg,
  },
  timerPaneLandscape: {
    flex: 0.55,
    flexDirection: 'column',
    backgroundColor: colors.bg,
  },
  timerPanePortrait: {
    flex: 0.6,
    flexDirection: 'column',
    backgroundColor: colors.bg,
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
  },
  dividerVertical: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  dividerHorizontal: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
});
