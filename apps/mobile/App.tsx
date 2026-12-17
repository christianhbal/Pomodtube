import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/components/AuthProvider';
import { FocusScreen } from './src/components/FocusScreen';
import { HomeScreen } from './src/components/HomeScreen';
import { NavRail, type TabKey } from './src/components/NavRail';
import { ProfileScreen } from './src/components/ProfileScreen';
import { ServerWakeOverlay } from './src/components/ServerWakeOverlay';
import { StatsScreen } from './src/components/StatsScreen';
import { usePomodoro } from './src/hooks/usePomodoro';
import { colors } from './src/theme';

const KEEP_AWAKE_TAG = 'pomodoro-running';

function AppShell() {
  const auth = useAuth();
  const pomodoro = usePomodoro({
    onSessionCompleted:
      auth.status === 'authenticated' ? auth.syncSession : undefined,
  });
  const [tab, setTab] = useState<TabKey>('main');

  const timerRunning = pomodoro.running || pomodoro.tryhard.running;

  // La pantalla no se apaga mientras corre una sesión, sin importar la pestaña.
  useEffect(() => {
    if (!timerRunning) return;

    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [timerRunning]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style={tab === 'main' ? 'light' : 'dark'} />
      <View style={styles.shell}>
        <NavRail
          active={tab}
          onChange={setTab}
          authenticated={auth.status === 'authenticated'}
          email={auth.user?.email}
          displayName={auth.user?.displayName}
        />

        <View style={styles.content}>
          {tab === 'main' ? (
            <HomeScreen pomodoro={pomodoro} onNavigate={setTab} />
          ) : null}
          {tab === 'focus' ? <FocusScreen pomodoro={pomodoro} /> : null}
          {tab === 'stats' ? <StatsScreen /> : null}
          {tab === 'profile' ? <ProfileScreen onNavigate={setTab} /> : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
        <ServerWakeOverlay />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  shell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bg,
  },
});
