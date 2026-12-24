import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'pomodoro.sessions.v1';
const MAX_SESSIONS = 2000;

export type SessionPhase = 'focus' | 'short' | 'long';

export type StudySession = {
  id: string;
  phase: SessionPhase;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
};

export type DayStat = {
  key: string;
  label: string;
  minutes: number;
  isToday: boolean;
};

export type StatsRange = 'week' | 'month';

export type DailyStreak = {
  /** Días consecutivos con al menos una sesión de foco. */
  count: number;
  /** Si hoy ya tiene una sesión de foco (la racha está activa hoy). */
  activeToday: boolean;
};

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

let cache: StudySession[] | null = null;
const listeners = new Set<() => void>();
let writeQueue: Promise<unknown> = Promise.resolve();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeSessions(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function ensureLoaded(): Promise<StudySession[]> {
  if (cache) return cache;

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? (parsed as StudySession[]) : [];
  } catch {
    cache = [];
  }

  return cache;
}

export function loadSessions(): Promise<StudySession[]> {
  return ensureLoaded();
}

/** Serializa escrituras para no pisar sesiones si coinciden sync + timer. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(task, task);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export async function addSession(
  input: Omit<StudySession, 'id'>,
): Promise<StudySession> {
  const session: StudySession = {
    ...input,
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  };

  await enqueue(async () => {
    const current = await ensureLoaded();
    const next = [...current, session].slice(-MAX_SESSIONS);
    cache = next;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    notify();
  });

  return session;
}

/** Agrega/actualiza el historial sin perder sesiones locales recientes. */
export async function mergeIntoHistory(
  sessions: StudySession[],
): Promise<void> {
  await enqueue(async () => {
    const current = await ensureLoaded();
    const next = mergeSessions(current, sessions);
    cache = next;
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    notify();
  });
}

/** Une local + remoto sin duplicar por `id`; el remoto gana. */
function mergeSessions(
  local: StudySession[],
  remote: StudySession[],
): StudySession[] {
  const byId = new Map<string, StudySession>();

  for (const session of [...local, ...remote]) {
    byId.set(session.id, session);
  }

  return [...byId.values()]
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt))
    .slice(-MAX_SESSIONS);
}

/** Al cerrar sesión no dejamos el historial de otra persona en el dispositivo. */
export async function clearSessions(): Promise<void> {
  await enqueue(async () => {
    cache = [];
    await AsyncStorage.removeItem(STORAGE_KEY);
    notify();
  });
}

function startOfWeek(now: Date): Date {
  const day = now.getDay(); // 0 = domingo
  const diff = (day + 6) % 7; // lunes = 0
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Minutos de foco necesarios en un día para activar la racha diaria. */
export const STREAK_MINUTES_PER_DAY = 25;
export const STREAK_MIN_SECONDS = STREAK_MINUTES_PER_DAY * 60;

/**
 * Racha diaria actual: días seguidos con al menos 25 minutos de foco.
 * Si hoy todavía no se llegó a los 25 minutos, la racha sigue viva cuando ayer
 * sí se cumplió; recién se corta al terminar un día completo sin ese mínimo.
 */
export function getDailyStreak(
  sessions: StudySession[],
  now = new Date(),
): DailyStreak {
  const secondsByDay = new Map<string, number>();

  for (const session of sessions) {
    if (session.phase !== 'focus' || session.durationSeconds <= 0) continue;
    const ended = new Date(session.endedAt);
    if (Number.isNaN(ended.getTime())) continue;
    const key = localDayKey(ended);
    secondsByDay.set(key, (secondsByDay.get(key) ?? 0) + session.durationSeconds);
  }

  const activeDays = new Set<string>();
  for (const [key, seconds] of secondsByDay) {
    if (seconds >= STREAK_MIN_SECONDS) activeDays.add(key);
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = localDayKey(today);
  const activeToday = activeDays.has(todayKey);

  let cursor = today;
  if (!activeToday) {
    cursor = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - 1,
    );
    if (!activeDays.has(localDayKey(cursor))) {
      return { count: 0, activeToday: false };
    }
  }

  let count = 0;
  while (activeDays.has(localDayKey(cursor))) {
    count += 1;
    cursor = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() - 1,
    );
  }

  return { count, activeToday };
}

/** Minutos de foco cuyo `endedAt` cae dentro del rango. */
function focusMinutes(
  sessions: StudySession[],
  start: Date,
  end: Date,
): number {
  const startMs = start.getTime();
  const endMs = end.getTime();

  return Math.round(
    sessions.reduce((sum, session) => {
      if (session.phase !== 'focus') return sum;

      const ended = new Date(session.endedAt).getTime();
      return ended >= startMs && ended < endMs
        ? sum + session.durationSeconds / 60
        : sum;
    }, 0),
  );
}

/**
 * Minutos de foco por día de la semana actual (lunes a domingo).
 * Solo cuenta fases `focus`: las pausas no son tiempo de estudio.
 */
export function getWeekStats(
  sessions: StudySession[],
  now = new Date(),
): DayStat[] {
  const monday = startOfWeek(now);

  return DAY_LABELS.map((label, index) => {
    const dayStart = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + index,
    );
    const dayEnd = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + index + 1,
    );

    return {
      key: dayStart.toISOString().slice(0, 10),
      label,
      minutes: focusMinutes(sessions, dayStart, dayEnd),
      isToday: isSameDay(dayStart, now),
    };
  });
}

/** Minutos de foco por cada día del mes actual. */
export function getMonthStats(
  sessions: StudySession[],
  now = new Date(),
): DayStat[] {
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const dayStart = new Date(year, month, day);
    const dayEnd = new Date(year, month, day + 1);

    return {
      key: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      label: String(day),
      minutes: focusMinutes(sessions, dayStart, dayEnd),
      isToday: isSameDay(dayStart, now),
    };
  });
}
