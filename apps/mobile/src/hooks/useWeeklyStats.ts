import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getMonthStats,
  getWeekStats,
  loadSessions,
  subscribeSessions,
  type StatsRange,
  type StudySession,
} from '../lib/sessionHistory';

const RANGE_KEY = 'stats.range.v1';

/**
 * Historial de foco en semana o mes. La vista elegida se recuerda entre
 * sesiones; los datos salen del mismo historial que ya se sincroniza.
 */
export function useWeeklyStats() {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [ready, setReady] = useState(false);
  const [range, setRangeState] = useState<StatsRange>('week');

  useEffect(() => {
    let cancelled = false;

    const refresh = () => {
      loadSessions().then((next) => {
        if (cancelled) return;
        setSessions(next);
        setReady(true);
      });
    };

    refresh();
    const unsubscribe = subscribeSessions(refresh);

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(RANGE_KEY)
      .then((saved) => {
        if (saved === 'week' || saved === 'month') setRangeState(saved);
      })
      .catch(() => {});
  }, []);

  const setRange = useCallback((next: StatsRange) => {
    setRangeState(next);
    AsyncStorage.setItem(RANGE_KEY, next).catch(() => {});
  }, []);

  const days = useMemo(
    () => (range === 'month' ? getMonthStats(sessions) : getWeekStats(sessions)),
    [range, sessions],
  );

  const totalMinutes = useMemo(
    () => days.reduce((sum, day) => sum + day.minutes, 0),
    [days],
  );

  return { days, totalMinutes, sessions, ready, range, setRange };
}
