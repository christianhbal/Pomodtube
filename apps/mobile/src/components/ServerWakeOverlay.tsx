import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getApiUrl } from '../lib/auth';
import { glass, radius } from '../theme';

/** Si el servidor no responde en este tiempo, mostramos la pantalla. */
const SLOW_DELAY_MS = 900;

/** Render puede tardar hasta un minuto en despertar. */
const CHECK_TIMEOUT_MS = 75_000;

type Phase = 'checking' | 'ready' | 'error' | 'dismissed';

async function checkServer(signal: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch(`${getApiUrl()}/health?t=${Date.now()}`, {
      cache: 'no-store',
      signal,
    });

    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Render duerme el backend cuando nadie lo usa. El primer request puede tardar
 * hasta un minuto; esta pantalla avisa mientras se inicia y bloquea la app solo
 * cuando la espera es real.
 */
export function ServerWakeOverlay() {
  const [phase, setPhase] = useState<Phase>('checking');
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const slowTimer = setTimeout(() => {
      if (!cancelled) setSlow(true);
    }, SLOW_DELAY_MS);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

    checkServer(controller.signal).then((ok) => {
      if (cancelled) return;

      clearTimeout(slowTimer);
      clearTimeout(timeout);
      setPhase(ok ? 'ready' : 'error');
    });

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  if (phase === 'ready' || phase === 'dismissed') return null;
  if (phase === 'checking' && !slow) return null;

  const retry = () => {
    setSlow(true);
    setPhase('checking');
    setAttempt((value) => value + 1);
  };

  return (
    <View
      style={styles.overlay}
      accessibilityLiveRegion="polite"
      accessibilityViewIsModal
    >
      <Image
        source={require('../../assets/rain/rain-1.jpg')}
        style={styles.bgImage}
        resizeMode="cover"
      />
      <View style={styles.bgShade} />
      <View style={styles.card}>
        <Text style={styles.eyebrow}>POMODTUBE</Text>

        {phase === 'checking' ? (
          <>
            <Text style={styles.title}>Estamos iniciando el servidor</Text>
            <Text style={styles.body}>
              Como no había nadie usando la aplicación, el servidor estaba en
              pausa. Se está iniciando automáticamente; esto puede demorar
              hasta un minuto.
            </Text>

            <ActivityIndicator
              color={glass.accent}
              size="large"
              style={styles.spinner}
            />

            <Text style={styles.note}>
              La aplicación continuará sola cuando esté lista.
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.title}>No pudimos iniciar el servidor</Text>
            <Text style={styles.body}>
              Revisá tu conexión y volvé a intentar. También podés continuar
              sin conexión para usar el temporizador.
            </Text>

            <Pressable
              onPress={retry}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.primary,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryText}>Reintentar</Text>
            </Pressable>

            <Pressable
              onPress={() => setPhase('dismissed')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondary,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryText}>Continuar sin conexión</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    elevation: 100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#08131F',
  },
  bgImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  bgShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 18, 31, 0.62)',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    gap: 12,
    padding: 24,
    backgroundColor: glass.panelStrong,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 22,
    shadowColor: glass.shadow,
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  eyebrow: {
    color: glass.accent,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: glass.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
  },
  body: {
    color: glass.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  spinner: {
    marginVertical: 4,
  },
  note: {
    color: glass.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  primary: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    borderRadius: radius.pill,
    backgroundColor: glass.accentStrong,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondary: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  secondaryText: {
    color: glass.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
});
