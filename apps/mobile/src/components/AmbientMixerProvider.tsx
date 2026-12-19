import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import {
  AMBIENT_SOUNDS,
  DEFAULT_AMBIENT_VOLUMES,
  type AmbientSoundId,
} from '../lib/ambientSounds';

const STORAGE_KEY = 'foco.ambient.v2';
const PLAYER_OPTIONS = { updateInterval: 500 } as const;
const FADE_IN_MS = 2600;
const FADE_IN_STEP_MS = 50;

type FadeTimers = Partial<Record<AmbientSoundId, ReturnType<typeof setInterval>>>;

const INITIAL_ENABLED: Record<AmbientSoundId, boolean> = {
  rain: false,
  heavyRain: false,
  storm: false,
  wind: false,
  ocean: false,
  fireplace: false,
};

const SOURCE_BY_ID = Object.fromEntries(
  AMBIENT_SOUNDS.map((sound) => [sound.id, sound.source]),
) as Record<AmbientSoundId, number>;

type PersistedMixer = {
  volumes?: Partial<Record<AmbientSoundId, number>>;
  enabled?: AmbientSoundId[];
};

type AmbientMixerValue = {
  ready: boolean;
  volumes: Record<AmbientSoundId, number>;
  playing: Record<AmbientSoundId, boolean>;
  activeCount: number;
  canResume: boolean;
  ensureLoaded: () => void;
  toggle: (id: AmbientSoundId) => void;
  setVolume: (id: AmbientSoundId, volume: number) => void;
  stopAll: () => void;
  resumeSaved: () => void;
};

const AmbientMixerContext = createContext<AmbientMixerValue | null>(null);

function clampVolume(value: number): number {
  return Math.min(1, Math.max(0, value));
}

// Los setters de expo-audio mutan el objeto nativo del player; los aislamos
// en helpers para que esta sincronizaci?n con el sistema externo sea expl?cita.
function configureLoopingPlayer(player: AudioPlayer, volume: number): void {
  player.loop = true;
  player.volume = volume;
}

function updatePlayerVolume(player: AudioPlayer, volume: number): void {
  player.volume = volume;
}

function cancelFadeIn(timers: FadeTimers, id: AmbientSoundId): void {
  const timer = timers[id];
  if (timer === undefined) return;
  clearInterval(timer);
  delete timers[id];
}

function cancelAllFadeIns(timers: FadeTimers): void {
  for (const id of Object.keys(timers) as AmbientSoundId[]) {
    cancelFadeIn(timers, id);
  }
}

// Entrada suave: arranca en 0 y sube hasta el volumen elegido con una curva
// smoothstep, para que el ambiente aparezca sin golpear el oído.
function startFadeIn(
  player: AudioPlayer,
  id: AmbientSoundId,
  targetVolume: number,
  timers: FadeTimers,
): void {
  cancelFadeIn(timers, id);
  player.volume = 0;

  const startedAt = Date.now();
  const timer = setInterval(() => {
    const progress = Math.min(1, (Date.now() - startedAt) / FADE_IN_MS);
    const eased = progress * progress * (3 - 2 * progress);
    player.volume = targetVolume * eased;

    if (progress >= 1) {
      player.volume = targetVolume;
      cancelFadeIn(timers, id);
    }
  }, FADE_IN_STEP_MS);

  timers[id] = timer;
}

function parsePersisted(raw: string | null): {
  volumes: Record<AmbientSoundId, number>;
  enabled: Record<AmbientSoundId, boolean>;
} {
  const volumes = { ...DEFAULT_AMBIENT_VOLUMES };
  const enabled = { ...INITIAL_ENABLED };

  if (!raw) return { volumes, enabled };

  try {
    const parsed = JSON.parse(raw) as PersistedMixer;

    for (const sound of AMBIENT_SOUNDS) {
      const storedVolume = parsed.volumes?.[sound.id];
      if (typeof storedVolume === 'number' && Number.isFinite(storedVolume)) {
        volumes[sound.id] = clampVolume(storedVolume);
      }
    }

    if (Array.isArray(parsed.enabled)) {
      for (const id of parsed.enabled) {
        if (id in enabled) enabled[id] = true;
      }
    }
  } catch {
    // Si el JSON quedó corrupto, volvemos a los valores por defecto.
  }

  return { volumes, enabled };
}

export function AmbientMixerProvider({ children }: { children: ReactNode }) {
  const [volumes, setVolumes] = useState<Record<AmbientSoundId, number>>({
    ...DEFAULT_AMBIENT_VOLUMES,
  });
  const [enabled, setEnabled] = useState<Record<AmbientSoundId, boolean>>({
    ...INITIAL_ENABLED,
  });
  const [hydrated, setHydrated] = useState(false);
  const [sourcesReady, setSourcesReady] = useState(false);
  const ready = hydrated && sourcesReady;

  // Los fuentes se cargan recién cuando hace falta (pestaña Sonidos o mezcla
  // guardada), así el resto de la app no descarga los audios al inicio.
  const rain = useAudioPlayer(
    sourcesReady ? SOURCE_BY_ID.rain : null,
    PLAYER_OPTIONS,
  );
  const heavyRain = useAudioPlayer(
    sourcesReady ? SOURCE_BY_ID.heavyRain : null,
    PLAYER_OPTIONS,
  );
  const storm = useAudioPlayer(
    sourcesReady ? SOURCE_BY_ID.storm : null,
    PLAYER_OPTIONS,
  );
  const wind = useAudioPlayer(
    sourcesReady ? SOURCE_BY_ID.wind : null,
    PLAYER_OPTIONS,
  );
  const ocean = useAudioPlayer(
    sourcesReady ? SOURCE_BY_ID.ocean : null,
    PLAYER_OPTIONS,
  );
  const fireplace = useAudioPlayer(
    sourcesReady ? SOURCE_BY_ID.fireplace : null,
    PLAYER_OPTIONS,
  );

  const rainStatus = useAudioPlayerStatus(rain);
  const heavyRainStatus = useAudioPlayerStatus(heavyRain);
  const stormStatus = useAudioPlayerStatus(storm);
  const windStatus = useAudioPlayerStatus(wind);
  const oceanStatus = useAudioPlayerStatus(ocean);
  const fireplaceStatus = useAudioPlayerStatus(fireplace);

  const players = useMemo<Record<AmbientSoundId, AudioPlayer>>(
    () => ({ rain, heavyRain, storm, wind, ocean, fireplace }),
    [rain, heavyRain, storm, wind, ocean, fireplace],
  );

  const statuses = useMemo<Record<AmbientSoundId, AudioStatus>>(
    () => ({
      rain: rainStatus,
      heavyRain: heavyRainStatus,
      storm: stormStatus,
      wind: windStatus,
      ocean: oceanStatus,
      fireplace: fireplaceStatus,
    }),
    [
      rainStatus,
      heavyRainStatus,
      stormStatus,
      windStatus,
      oceanStatus,
      fireplaceStatus,
    ],
  );

  const volumesRef = useRef(volumes);
  const enabledRef = useRef(enabled);
  const initializedRef = useRef(false);
  const fadeTimersRef = useRef<FadeTimers>({});

  useEffect(() => {
    volumesRef.current = volumes;
  }, [volumes]);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  // Preferencias locales: la mezcla sobrevive a recargas en este dispositivo.
  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled) return;
        const parsed = parsePersisted(raw);
        const hasSavedMix = AMBIENT_SOUNDS.some(
          (sound) => parsed.enabled[sound.id],
        );
        setVolumes(parsed.volumes);
        setEnabled(parsed.enabled);
        if (hasSavedMix) setSourcesReady(true);
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
    }).catch(() => {});
  }, []);

  // Configura loop/volumen cuando los players ya tienen su fuente. En nativo
  // reanuda la mezcla guardada; en web el navegador exige un toque primero.
  useLayoutEffect(() => {
    if (!hydrated || !sourcesReady) {
      initializedRef.current = false;
      return;
    }

    if (initializedRef.current) return;
    initializedRef.current = true;

    for (const sound of AMBIENT_SOUNDS) {
      configureLoopingPlayer(players[sound.id], volumesRef.current[sound.id]);
    }

    if (Platform.OS !== 'web') {
      for (const sound of AMBIENT_SOUNDS) {
        if (enabledRef.current[sound.id]) {
          startFadeIn(
            players[sound.id],
            sound.id,
            volumesRef.current[sound.id],
            fadeTimersRef.current,
          );
          players[sound.id].play();
        }
      }
    }
  }, [hydrated, players, sourcesReady]);

  // Guarda cambios con un pequeño debounce para no escribir en cada píxel
  // que se arrastra el control de volumen.
  useEffect(() => {
    if (!hydrated) return;

    const timeout = setTimeout(() => {
      const payload: PersistedMixer = {
        volumes,
        enabled: AMBIENT_SOUNDS.filter((sound) => enabled[sound.id]).map(
          (sound) => sound.id,
        ),
      };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
    }, 220);

    return () => clearTimeout(timeout);
  }, [enabled, hydrated, volumes]);

  const ensureLoaded = useCallback(() => {
    setSourcesReady(true);
  }, []);

  useEffect(() => {
    const timers = fadeTimersRef.current;
    return () => cancelAllFadeIns(timers);
  }, []);

  const toggle = useCallback(
    (id: AmbientSoundId) => {
      if (!ready) return;

      const player = players[id];
      const isPlaying = statuses[id]?.playing ?? player.playing;

      if (isPlaying) {
        cancelFadeIn(fadeTimersRef.current, id);
        player.pause();
        setEnabled((previous) => ({ ...previous, [id]: false }));
      } else {
        startFadeIn(
          player,
          id,
          volumesRef.current[id],
          fadeTimersRef.current,
        );
        player.play();
        setEnabled((previous) => ({ ...previous, [id]: true }));
      }
    },
    [players, ready, statuses],
  );

  const setVolume = useCallback(
    (id: AmbientSoundId, value: number) => {
      const next = clampVolume(value);

      cancelFadeIn(fadeTimersRef.current, id);
      if (initializedRef.current) {
        updatePlayerVolume(players[id], next);
      }

      setVolumes((previous) =>
        previous[id] === next ? previous : { ...previous, [id]: next },
      );
    },
    [players],
  );

  const stopAll = useCallback(() => {
    cancelAllFadeIns(fadeTimersRef.current);
    for (const sound of AMBIENT_SOUNDS) {
      players[sound.id].pause();
    }
    setEnabled({ ...INITIAL_ENABLED });
  }, [players]);

  const resumeSaved = useCallback(() => {
    if (!ready) return;

    for (const sound of AMBIENT_SOUNDS) {
      if (enabledRef.current[sound.id]) {
        startFadeIn(
          players[sound.id],
          sound.id,
          volumesRef.current[sound.id],
          fadeTimersRef.current,
        );
        players[sound.id].play();
      }
    }
  }, [players, ready]);

  const playing = useMemo<Record<AmbientSoundId, boolean>>(
    () => ({
      rain: rainStatus.playing,
      heavyRain: heavyRainStatus.playing,
      storm: stormStatus.playing,
      wind: windStatus.playing,
      ocean: oceanStatus.playing,
      fireplace: fireplaceStatus.playing,
    }),
    [
      rainStatus.playing,
      heavyRainStatus.playing,
      stormStatus.playing,
      windStatus.playing,
      oceanStatus.playing,
      fireplaceStatus.playing,
    ],
  );

  const activeCount = AMBIENT_SOUNDS.reduce(
    (total, sound) => total + (playing[sound.id] ? 1 : 0),
    0,
  );
  const enabledCount = AMBIENT_SOUNDS.reduce(
    (total, sound) => total + (enabled[sound.id] ? 1 : 0),
    0,
  );

  const value = useMemo<AmbientMixerValue>(
    () => ({
      ready,
      volumes,
      playing,
      activeCount,
      canResume: ready && enabledCount > activeCount,
      ensureLoaded,
      toggle,
      setVolume,
      stopAll,
      resumeSaved,
    }),
    [
      activeCount,
      enabledCount,
      ensureLoaded,
      playing,
      ready,
      resumeSaved,
      setVolume,
      stopAll,
      toggle,
      volumes,
    ],
  );

  return (
    <AmbientMixerContext.Provider value={value}>
      {children}
    </AmbientMixerContext.Provider>
  );
}

export function useAmbientMixer(): AmbientMixerValue {
  const context = useContext(AmbientMixerContext);
  if (!context) {
    throw new Error('useAmbientMixer debe usarse dentro de AmbientMixerProvider');
  }
  return context;
}
