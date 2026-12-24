import { authedFetch } from './auth';

export type SubjectStatus = 'pending' | 'in_progress' | 'done';

export type StudySubject = {
  id: string;
  name: string;
  code?: string;
  status: SubjectStatus;
};

export type StudySemester = {
  id: string;
  name: string;
  subjects: StudySubject[];
};

export type StudyYear = {
  id: string;
  number: number;
  name: string;
  semesters: StudySemester[];
};

export type StudyPlan = {
  title: string;
  years: StudyYear[];
};

export type StudyPlanDocument = {
  title: string;
  sourceName: string | null;
  years: StudyYear[];
  updatedAt: string | null;
};

export type ParsePdfResult = {
  plan: StudyPlan;
  sourceName: string;
  subjectsFound: number;
  engine: 'ai' | 'heuristic';
  notice?: string;
  savedRemotely: boolean;
  updatedAt: string | null;
};

export const EMPTY_PLAN: StudyPlanDocument = {
  title: 'Plan de estudios',
  sourceName: null,
  years: [],
  updatedAt: null,
};

export function nextStatus(status: SubjectStatus): SubjectStatus {
  if (status === 'pending') return 'in_progress';
  if (status === 'in_progress') return 'done';
  return 'pending';
}

export function statusLabel(status: SubjectStatus): string {
  if (status === 'done') return 'Finalizado';
  if (status === 'in_progress') return 'Cursada aprobada';
  return 'Pendiente';
}

export function countSubjects(years: StudyYear[]): {
  total: number;
  inProgress: number;
  done: number;
} {
  let total = 0;
  let inProgress = 0;
  let done = 0;

  for (const year of years) {
    for (const semester of year.semesters) {
      for (const subject of semester.subjects) {
        total += 1;
        if (subject.status === 'done') done += 1;
        else if (subject.status === 'in_progress') inProgress += 1;
      }
    }
  }

  return { total, inProgress, done };
}

function normalizeStatus(value: unknown): SubjectStatus {
  if (value === 'in_progress' || value === 'done') return value;
  return 'pending';
}

export function normalizePlan(value: unknown): StudyPlan | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.years)) return null;

  const years: StudyYear[] = record.years
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((year, yearIndex) => {
      const number =
        typeof year.number === 'number' && Number.isInteger(year.number) && year.number > 0
          ? year.number
          : yearIndex + 1;
      const semesters = Array.isArray(year.semesters) ? year.semesters : [];

      return {
        id: typeof year.id === 'string' && year.id ? year.id : `year-${number}`,
        number,
        name: typeof year.name === 'string' && year.name ? year.name : `${number}° Año`,
        semesters: semesters
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((semester, semesterIndex) => {
            const subjects = Array.isArray(semester.subjects) ? semester.subjects : [];
            return {
              id:
                typeof semester.id === 'string' && semester.id
                  ? semester.id
                  : `sem-${number}-${semesterIndex + 1}`,
              name:
                typeof semester.name === 'string' && semester.name
                  ? semester.name
                  : `${semesterIndex + 1}° Cuatrimestre`,
              subjects: subjects
                .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
                .map((subject, subjectIndex) => ({
                  id:
                    typeof subject.id === 'string' && subject.id
                      ? subject.id
                      : `sub-${number}-${semesterIndex + 1}-${subjectIndex + 1}`,
                  name: typeof subject.name === 'string' ? subject.name.slice(0, 140) : 'Materia',
                  ...(typeof subject.code === 'string' && subject.code
                    ? { code: subject.code.slice(0, 40) }
                    : {}),
                  status: normalizeStatus(subject.status),
                })),
            };
          }),
      };
    })
    .filter((year) => year.semesters.length > 0);

  return {
    title: typeof record.title === 'string' && record.title ? record.title : 'Plan de estudios',
    years,
  };
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await response.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function fetchRemoteStudyPlan(): Promise<StudyPlanDocument | null> {
  const response = await authedFetch('/v1/study-plan');
  if (!response.ok) return null;

  const data = await readJson(response);
  const plan = normalizePlan(data?.plan);
  if (!plan || plan.years.length === 0) return null;

  return {
    ...plan,
    sourceName: typeof data?.sourceName === 'string' ? data.sourceName : null,
    updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : null,
  };
}

export async function saveRemoteStudyPlan(doc: StudyPlanDocument): Promise<void> {
  const response = await authedFetch('/v1/study-plan', {
    method: 'PUT',
    body: JSON.stringify({
      title: doc.title,
      sourceName: doc.sourceName,
      years: doc.years,
    }),
  });

  if (!response.ok) {
    throw new Error('study_plan_save_failed');
  }
}

export async function deleteRemoteStudyPlan(): Promise<void> {
  await authedFetch('/v1/study-plan', { method: 'DELETE' });
}

export async function parseStudyPlanPdf(
  fileName: string,
  pdfBase64: string,
): Promise<ParsePdfResult> {
  const response = await authedFetch('/v1/study-plan/parse', {
    method: 'POST',
    body: JSON.stringify({ fileName, pdfBase64 }),
  });

  const data = await readJson(response);
  if (!response.ok || !data) {
    throw new Error(data?.error === 'invalid_pdf' ? 'invalid_pdf' : 'parse_failed');
  }

  const plan = normalizePlan(data.plan);
  if (!plan) throw new Error('parse_failed');

  return {
    plan,
    sourceName: typeof data.sourceName === 'string' ? data.sourceName : fileName,
    subjectsFound: Number(data.subjectsFound ?? 0),
    engine: data.engine === 'ai' ? 'ai' : 'heuristic',
    notice: typeof data.notice === 'string' ? data.notice : undefined,
    savedRemotely: Boolean(data.savedRemotely),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  };
}
