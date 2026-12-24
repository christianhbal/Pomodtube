import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  AmbientMixerProvider,
  useAmbientMixer,
} from './src/components/AmbientMixerProvider';
import { AppBackgroundProvider } from './src/components/AppBackgroundProvider';
import { AppBackdrop } from './src/components/AppBackdrop';
import { AuthProvider, useAuth } from './src/components/AuthProvider';
import { FocusScreen } from './src/components/FocusScreen';
import { HomeScreen } from './src/components/HomeScreen';
import { NavRail, type TabKey } from './src/components/NavRail';
import { ProfileScreen } from './src/components/ProfileScreen';
import { ServerWakeOverlay } from './src/components/ServerWakeOverlay';
import { SoundsScreen } from './src/components/SoundsScreen';
import { StatsScreen } from './src/components/StatsScreen';
import { StudyPlanProvider } from './src/components/StudyPlanProvider';
import { StudyPlanScreen } from './src/components/StudyPlanScreen';
import { usePomodoro } from './src/hooks/usePomodoro';

const KEEP_AWAKE_TAG = 'pomodoro-running';

/** Avisa al mixer cuándo hay una sesión de foco activa para atar el ambiente. */
function FocusAudioSync({ active }: { active: boolean }) {
  const { setFocusActive } = useAmbientMixer();

  useEffect(() => {
    setFocusActive(active);
  }, [active, setFocusActive]);

  return null;
}

function AppShell() {
  const auth = useAuth();
  const pomodoro = usePomodoro({
    onSessionCompleted:
      auth.status === 'authenticated' ? auth.syncSession : undefined,
  });
  const [tab, setTab] = useState<TabKey>('main');
  const previousAuthStatus = useRef(auth.status);

  // Al iniciar sesión (o registrarse), volver siempre a Home.
  useEffect(() => {
    const previous = previousAuthStatus.current;
    previousAuthStatus.current = auth.status;

    if (previous !== 'authenticated' && auth.status === 'authenticated') {
      setTab('main');
    }
  }, [auth.status]);

  const timerRunning = pomodoro.running || pomodoro.tryhard.running;
  const focusRunning =
    pomodoro.mode === 'tryhard'
      ? pomodoro.tryhard.running
      : pomodoro.phase === 'focus' && pomodoro.running;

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
      <FocusAudioSync active={focusRunning} />
      <StatusBar style="light" />
      <AppBackdrop
        overlay={
          <NavRail
            active={tab}
            onChange={setTab}
            authenticated={auth.status === 'authenticated'}
          />
        }
      >
        {tab === 'main' ? (
          <HomeScreen pomodoro={pomodoro} onNavigate={setTab} />
        ) : null}
        {tab === 'focus' ? <FocusScreen pomodoro={pomodoro} /> : null}
        {tab === 'stats' ? <StatsScreen /> : null}
        {tab === 'plan' ? <StudyPlanScreen /> : null}
        {tab === 'sounds' ? <SoundsScreen /> : null}
        {tab === 'profile' ? <ProfileScreen onNavigate={setTab} /> : null}
      </AppBackdrop>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <AmbientMixerProvider>
          <AuthProvider>
            <AppBackgroundProvider>
              <StudyPlanProvider>
                <AppShell />
              </StudyPlanProvider>
            </AppBackgroundProvider>
          </AuthProvider>
        </AmbientMixerProvider>
        <ServerWakeOverlay />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#08131F',
  },
  safe: {
    flex: 1,
    backgroundColor: '#08131F',
  },
});
