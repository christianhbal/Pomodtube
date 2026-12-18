import { useEffect, useMemo, useState } from 'react';
import {
  getDailyStreak,
  loadSessions,
  subscribeSessions,
  type DailyStreak,
  type StudySession,
} from '../lib/sessionHistory';

/** Racha diaria calculada del mismo historial local/sincronizado que las stats. */
export function useDailyStreak(): DailyStreak {
  const [sessions, setSessions] = useState<StudySession[]>([]);

  useEffect(() => {
    let cancelled = false;

    const refresh = () => {
      loadSessions().then((next) => {
        if (!cancelled) setSessions(next);
      });
    };

    refresh();
    const unsubscribe = subscribeSessions(refresh);

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return useMemo(() => getDailyStreak(sessions), [sessions]);
}
