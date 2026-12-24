import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  deleteRemoteStudyPlan,
  EMPTY_PLAN,
  fetchRemoteStudyPlan,
  nextStatus,
  normalizePlan,
  parseStudyPlanPdf,
  saveRemoteStudyPlan,
  type ParsePdfResult,
  type StudyPlanDocument,
} from '../lib/studyPlan';
import { useAuth } from './AuthProvider';

const STORAGE_PREFIX = 'studyPlan.v1';
const ANON_SCOPE = 'anon';

const LOCAL_SAVE_ERROR = 'No se pudo guardar en este dispositivo.';

function storageKey(scope: string): string {
  return `${STORAGE_PREFIX}.${scope}`;
}

async function readLocal(scope: string): Promise<StudyPlanDocument | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const plan = normalizePlan(parsed);
    if (!plan) return null;
    return {
      ...plan,
      sourceName: typeof parsed.sourceName === 'string' ? parsed.sourceName : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return null;
  }
}

async function writeLocal(scope: string, doc: StudyPlanDocument): Promise<void> {
  await AsyncStorage.setItem(storageKey(scope), JSON.stringify(doc));
}

function nameKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function carryOverStatuses(
  next: StudyPlanDocument,
  previous: StudyPlanDocument | null,
): StudyPlanDocument {
  if (!previous || previous.years.length === 0) return next;

  const statuses = new Map<string, StudyPlanDocument['years'][number]['semesters'][number]['subjects'][number]['status']>();
  for (const year of previous.years) {
    for (const semester of year.semesters) {
      for (const subject of semester.subjects) {
        statuses.set(nameKey(subject.name), subject.status);
      }
    }
  }

  return {
    ...next,
    years: next.years.map((year) => ({
      ...year,
      semesters: year.semesters.map((semester) => ({
        ...semester,
        subjects: semester.subjects.map((subject) => {
          const status = statuses.get(nameKey(subject.name));
          return status ? { ...subject, status } : subject;
        }),
      })),
    })),
  };
}

type LoadedPlan = {
  scope: string;
  doc: StudyPlanDocument;
  ready: boolean;
  error: string | null;
};

export type StudyPlanContextValue = {
  doc: StudyPlanDocument;
  ready: boolean;
  error: string | null;
  uploadPdf: (fileName: string, base64: string) => Promise<ParsePdfResult>;
  renamePlan: (title: string) => void;
  cycleSubject: (subjectId: string) => void;
  addSubject: (semesterId: string, name: string) => void;
  removeSubject: (subjectId: string) => void;
  clearPlan: () => Promise<void>;
  clearError: () => void;
};

const StudyPlanContext = createContext<StudyPlanContextValue | null>(null);

/**
 * Plan de estudios por usuario: caché local en AsyncStorage + sincronización
 * con Supabase (`study_plans`). Los toques sobre las materias se reflejan al
 * instante y se suben en segundo plano.
 */
export function StudyPlanProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const userId = user?.id ?? null;
  const authenticated = status === 'authenticated' && Boolean(userId);
  const scope = authenticated && userId ? `user.${userId}` : ANON_SCOPE;

  const [loaded, setLoaded] = useState<LoadedPlan | null>(null);
  const loadId = useRef(0);

  const current = loaded?.scope === scope ? loaded : null;
  const doc = current?.doc ?? EMPTY_PLAN;
  const ready = status !== 'loading' && Boolean(current?.ready);
  const error = current?.error ?? null;
  const docRef = useRef(doc);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  useEffect(() => {
    if (status === 'loading') return;

    const id = ++loadId.current;
    let cancelled = false;
    const isCurrent = () => !cancelled && id === loadId.current;

    const publish = (next: Pick<LoadedPlan, 'doc' | 'ready' | 'error'>) => {
      if (!isCurrent()) return;
      setLoaded({ scope, ...next });
    };

    (async () => {
      const cached = await readLocal(scope);
      publish({ doc: cached ?? EMPTY_PLAN, ready: true, error: null });

      if (!authenticated || !userId) return;

      try {
        const remote = await fetchRemoteStudyPlan();
        if (!isCurrent()) return;
        if (!remote) {
          if (cached && cached.years.length > 0) {
            await saveRemoteStudyPlan(cached).catch(() => undefined);
          }
          return;
        }

        const remoteTime = remote.updatedAt ?? '';
        const localTime = cached?.updatedAt ?? '';
        if (!cached || cached.years.length === 0 || remoteTime >= localTime) {
          publish({ doc: remote, ready: true, error: null });
          await writeLocal(scope, remote).catch(() => undefined);
        } else {
          await saveRemoteStudyPlan(cached).catch(() => undefined);
        }
      } catch {
        // Sin red o sin migración: queda la copia local.
      }
    })().catch(() => {
      publish({ doc: EMPTY_PLAN, ready: true, error: null });
    });

    return () => {
      cancelled = true;
    };
  }, [authenticated, scope, status, userId]);

  const applyDoc = useCallback(
    async (next: StudyPlanDocument, previous: StudyPlanDocument) => {
      loadId.current += 1;
      const stamped: StudyPlanDocument = {
        ...next,
        updatedAt: new Date().toISOString(),
      };

      docRef.current = stamped;
      setLoaded((state) =>
        state && state.scope === scope
          ? { ...state, doc: stamped, error: null }
          : state,
      );

      try {
        await writeLocal(scope, stamped);
      } catch {
        setLoaded((state) =>
          state && state.scope === scope
            ? { ...state, doc: previous, error: LOCAL_SAVE_ERROR }
            : state,
        );
        return;
      }

      if (!authenticated || !userId) return;

      await saveRemoteStudyPlan(stamped).catch(() => undefined);
    },
    [authenticated, scope, userId],
  );

  const uploadPdf = useCallback(
    async (fileName: string, base64: string): Promise<ParsePdfResult> => {
      const previous = docRef.current;
      const result = await parseStudyPlanPdf(fileName, base64);
      const merged = carryOverStatuses(
        {
          title: result.plan.title,
          sourceName: result.sourceName,
          years: result.plan.years,
          updatedAt: result.updatedAt,
        },
        previous,
      );
      docRef.current = merged;
      await applyDoc(merged, previous);
      return result;
    },
    [applyDoc],
  );

  const renamePlan = useCallback(
    (title: string) => {
      const clean = title.trim().slice(0, 120);
      if (!clean || clean === docRef.current.title) return;
      const previous = docRef.current;
      const next: StudyPlanDocument = { ...previous, title: clean };
      docRef.current = next;
      void applyDoc(next, previous);
    },
    [applyDoc],
  );

  const cycleSubject = useCallback(
    (subjectId: string) => {
      const previous = docRef.current;
      const next: StudyPlanDocument = {
        ...previous,
        years: previous.years.map((year) => ({
          ...year,
          semesters: year.semesters.map((semester) => ({
            ...semester,
            subjects: semester.subjects.map((subject) =>
              subject.id === subjectId
                ? { ...subject, status: nextStatus(subject.status) }
                : subject,
            ),
          })),
        })),
      };
      docRef.current = next;
      void applyDoc(next, previous);
    },
    [applyDoc],
  );

  const addSubject = useCallback(
    (semesterId: string, name: string) => {
      const clean = name.trim().slice(0, 120);
      if (!clean) return;

      const previous = docRef.current;
      const next: StudyPlanDocument = {
        ...previous,
        years: previous.years.map((year) => ({
          ...year,
          semesters: year.semesters.map((semester) =>
            semester.id === semesterId
              ? {
                  ...semester,
                  subjects: [
                    ...semester.subjects,
                    {
                      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                      name: clean,
                      status: 'pending' as const,
                    },
                  ],
                }
              : semester,
          ),
        })),
      };
      docRef.current = next;
      void applyDoc(next, previous);
    },
    [applyDoc],
  );

  const removeSubject = useCallback(
    (subjectId: string) => {
      const previous = docRef.current;
      const next: StudyPlanDocument = {
        ...previous,
        years: previous.years.map((year) => ({
          ...year,
          semesters: year.semesters.map((semester) => ({
            ...semester,
            subjects: semester.subjects.filter((subject) => subject.id !== subjectId),
          })),
        })),
      };
      docRef.current = next;
      void applyDoc(next, previous);
    },
    [applyDoc],
  );

  const clearPlan = useCallback(async () => {
    const previous = docRef.current;
    const empty = { ...EMPTY_PLAN };
    docRef.current = empty;
    await applyDoc(empty, previous);
    await AsyncStorage.removeItem(storageKey(scope)).catch(() => undefined);
    if (authenticated && userId) {
      await deleteRemoteStudyPlan().catch(() => undefined);
    }
  }, [applyDoc, authenticated, scope, userId]);

  const clearError = useCallback(() => {
    setLoaded((state) =>
      state && state.scope === scope && state.error
        ? { ...state, error: null }
        : state,
    );
  }, [scope]);

  const value = useMemo<StudyPlanContextValue>(
    () => ({
      doc,
      ready,
      error,
      uploadPdf,
      renamePlan,
      cycleSubject,
      addSubject,
      removeSubject,
      clearPlan,
      clearError,
    }),
    [
      addSubject,
      clearError,
      clearPlan,
      cycleSubject,
      doc,
      error,
      ready,
      removeSubject,
      renamePlan,
      uploadPdf,
    ],
  );

  return (
    <StudyPlanContext.Provider value={value}>
      {children}
    </StudyPlanContext.Provider>
  );
}

export function useStudyPlan(): StudyPlanContextValue {
  const value = useContext(StudyPlanContext);
  if (!value) {
    throw new Error('useStudyPlan debe usarse dentro de StudyPlanProvider');
  }
  return value;
}
