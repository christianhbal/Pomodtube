import { z } from 'zod';
import type { PdfDocumentContent } from './pdfText.js';
import { analyzeTablePdf } from './studyPlanTable.js';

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

export type AnalysisResult = {
  plan: StudyPlan;
  subjectsFound: number;
  engine: 'ai' | 'heuristic';
  notice?: string;
};

const AiSubjectSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().max(32).optional(),
});

const AiSemesterSchema = z.object({
  name: z.string().trim().min(1).max(60),
  subjects: z.array(AiSubjectSchema).max(80),
});

const AiYearSchema = z.object({
  number: z.coerce.number().int().min(1).max(12),
  name: z.string().trim().max(60).optional(),
  semesters: z.array(AiSemesterSchema).max(6),
});

const AiResponseSchema = z.object({
  title: z.string().trim().max(120).optional(),
  years: z.array(AiYearSchema).min(1).max(12),
});

const ROMAN: Record<string, number> = {
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
};

const WORD_NUMBERS: Record<string, number> = {
  primero: 1,
  primer: 1,
  segundo: 2,
  tercero: 3,
  tercer: 3,
  cuarto: 4,
  quinto: 5,
  sexto: 6,
  unico: 1,
  única: 1,
};

const BOILERPLATE =
  /^(plan de estudios|carrera|universidad|facultad|departamento|titulo|título|diploma|resolucion|resolución|anexo|artículo|articulo|pagina|página|hoja|total|totales|horas|créditos|creditos|carga horaria|correlativas|requisitos|modalidad|duración|duracion|campo|eje|orientación|orientacion|optativa|electiva|nota|observaciones|firma|secretaría|secretaria|fecha|año lectivo|anio lectivo|cv|codigo|cod|asignatura|materia|semestre|cuatrimestre|año|anio|nivel|year|course)$/i;

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 28);
}

function makeId(prefix: string, parts: (string | number)[]): string {
  return `${prefix}-${parts.map((part) => slug(String(part)) || 'x').join('-')}`;
}

function parseHeaderNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const key = raw.toLowerCase().replace(/[°º.]/g, '');
  if (/^\d+$/.test(key)) return Number(key);
  return WORD_NUMBERS[key] ?? ROMAN[key] ?? null;
}

function normalizeSemesterName(number: number, source: string): string {
  const label = /semestre/i.test(source) ? 'Semestre' : 'Cuatrimestre';
  return `${number}° ${label}`;
}

function cleanSubjectLine(line: string): { name: string; code?: string } | null {
  let text = line
    .replace(/^[\s|·•▪◦\-–—*]+/, '')
    .replace(/\s*\|\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Quita numeración inicial (1., 1°, 1-) y viñetas.
  text = text.replace(/^(?:\d{1,2}\s*[.°º)\-]|[•▪◦\-–—*])\s*/, '').trim();

  let code: string | undefined;
  const codeMatch = text.match(/^([A-Z]{2,8}[-_.]?\d{2,4}[A-Z]?)\s*[-–:.)]?\s+(.+)$/);
  if (codeMatch?.[1] && codeMatch[2]) {
    code = codeMatch[1];
    text = codeMatch[2].trim();
  }

  // Recorta cargas horarias / créditos al final.
  text = text
    .replace(/\s*[-–|]?\s*\(?\d{1,3}\s*(?:hs?\.?|horas?|cr[eé]ditos?|credits?|h)\s*\)?\s*$/i, '')
    .replace(/\s*[-–|]\s*\d{1,3}\s*$/, '')
    .replace(/^["'«»]+|["'«»]+$/g, '')
    .trim();

  if (text.length < 3 || text.length > 110) return null;
  if (!/[A-Za-zÁÉÍÓÚÑÜáéíóúñü]{3,}/.test(text)) return null;
  if (/^[\d\s.,:/\-]+$/.test(text)) return null;
  if (BOILERPLATE.test(text)) return null;
  if (/^(?:www\.|http|@)/i.test(text)) return null;

  return { name: text, code };
}

function buildPlan(title: string, years: StudyYear[]): StudyPlan {
  const sorted = years
    .sort((a, b) => a.number - b.number)
    .map((year, index) => ({
      ...year,
      number: index + 1,
      name: year.name || `${index + 1}° Año`,
      semesters: year.semesters
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }))
        .map((semester) => ({
          ...semester,
          subjects: semester.subjects.map((subject) => ({
            ...subject,
            status: 'pending' as SubjectStatus,
          })),
        })),
    }));

  return { title, years: sorted };
}

/**
 * Analizador estructural usado cuando no hay clave de IA configurada.
 * Reconoce encabezados de año/cuatrimestre y líneas de materias en PDFs
 * generados desde Word, Excel, Google Docs o LaTeX.
 */
export function analyzeWithHeuristics(text: string, fallbackTitle: string): AnalysisResult {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const yearMap = new Map<number, Map<number, StudySubject[]>>();
  let currentYear = 1;
  let currentSemester = 1;
  let foundStructure = false;
  let title = fallbackTitle;

  const bucket = (yearNumber: number, semesterNumber: number): StudySubject[] => {
    let semesters = yearMap.get(yearNumber);
    if (!semesters) {
      semesters = new Map<number, StudySubject[]>();
      yearMap.set(yearNumber, semesters);
    }
    let subjects = semesters.get(semesterNumber);
    if (!subjects) {
      subjects = [];
      semesters.set(semesterNumber, subjects);
    }
    return subjects;
  };

  for (const line of lines) {
    if (/^\d{1,3}$/.test(line) || /p[aá]gina\s*\d+/i.test(line)) continue;
    if (/^plan de estudios\b/i.test(line) && title === fallbackTitle) {
      const rest = line.replace(/^plan de estudios\s*[:\-–]*\s*/i, '').trim();
      if (rest.length > 3) title = rest.slice(0, 100);
      continue;
    }

    const yearMatch = line.match(
      /^(?:(?:año|anio|year|curso|nivel)\s*[:°º.\-]?\s*([1-6ivx]+|primero|primer|segundo|tercero|cuarto|quinto|sexto)\b|(primer|segundo|tercero|cuarto|quinto|sexto)\s+año\b)/i,
    );
    if (yearMatch) {
      const number = parseHeaderNumber(yearMatch[1] ?? yearMatch[2]);
      if (number) {
        currentYear = number;
        currentSemester = 1;
        bucket(currentYear, currentSemester);
        foundStructure = true;
        continue;
      }
    }

    const semesterMatch = line.match(
      /^(?:(primer|segundo|tercer|cuarto|[1-4][°º]?|[ivx]+)\s+)?(cuatrimestre|semestre|trimestre|periodo)\b/i,
    );
    if (semesterMatch) {
      const number = parseHeaderNumber(semesterMatch[1]) ?? 1;
      currentSemester = number;
      bucket(currentYear, currentSemester);
      foundStructure = true;
      continue;
    }

    const subject = cleanSubjectLine(line);
    if (!subject) continue;

    const subjects = bucket(currentYear, currentSemester);
    const key = subject.name.toLowerCase();
    if (subjects.some((existing) => existing.name.toLowerCase() === key)) continue;

    subjects.push({
      id: makeId('sub', [currentYear, currentSemester, subject.name]),
      name: subject.name,
      ...(subject.code ? { code: subject.code } : {}),
      status: 'pending',
    });
  }

  const totalSubjects = Array.from(yearMap.values()).reduce(
    (sum, semesters) =>
      sum + Array.from(semesters.values()).reduce((acc, list) => acc + list.length, 0),
    0,
  );

  // Si el PDF no tenía encabezados explícitos, reparte las materias detectadas
  // en años de 2 cuatrimestres (hasta 6 materias por cuatrimestre).
  if (!foundStructure && totalSubjects > 0) {
    const flat: StudySubject[] = [];
    for (const semesters of yearMap.values()) {
      for (const subjects of semesters.values()) flat.push(...subjects);
    }
    const perSemester = flat.length > 12 ? 6 : 5;
    const regrouped = new Map<number, Map<number, StudySubject[]>>();
    flat.forEach((subject, index) => {
      const yearNumber = Math.floor(index / (perSemester * 2)) + 1;
      const semesterNumber = Math.floor((index % (perSemester * 2)) / perSemester) + 1;
      const subjects = bucketIn(regrouped, yearNumber, semesterNumber);
      subjects.push({
        ...subject,
        id: makeId('sub', [yearNumber, semesterNumber, subject.name]),
      });
    });
    yearMap.clear();
    for (const [year, semesters] of regrouped) yearMap.set(year, semesters);
  }

  const years: StudyYear[] = Array.from(yearMap.entries())
    .filter(([, semesters]) => Array.from(semesters.values()).some((list) => list.length > 0))
    .map(([number, semesters]) => ({
      id: makeId('year', [number]),
      number,
      name: `${number}° Año`,
      semesters: Array.from(semesters.entries())
        .map(([semesterNumber, subjects]) => ({
          id: makeId('sem', [number, semesterNumber]),
          name: normalizeSemesterName(semesterNumber, 'cuatrimestre'),
          subjects: subjects.filter((subject) => subject.name.length > 0),
        }))
        .filter((semester) => semester.subjects.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })),
    }))
    .filter((year) => year.semesters.length > 0);

  const finalYears =
    years.length > 0
      ? years
      : [
          {
            id: 'year-1',
            number: 1,
            name: '1° Año',
            semesters: [
              { id: 'sem-1-1', name: '1° Cuatrimestre', subjects: [] },
              { id: 'sem-1-2', name: '2° Cuatrimestre', subjects: [] },
            ],
          },
        ];

  return {
    plan: buildPlan(title, finalYears),
    subjectsFound: totalSubjects,
    engine: 'heuristic',
    notice:
      totalSubjects === 0
        ? 'El PDF no tiene texto seleccionable (probablemente es un escaneo). Podés agregar las materias a mano.'
        : undefined,
  };
}

function bucketIn(
  map: Map<number, Map<number, StudySubject[]>>,
  yearNumber: number,
  semesterNumber: number,
): StudySubject[] {
  let semesters = map.get(yearNumber);
  if (!semesters) {
    semesters = new Map<number, StudySubject[]>();
    map.set(yearNumber, semesters);
  }
  let subjects = semesters.get(semesterNumber);
  if (!subjects) {
    subjects = [];
    semesters.set(semesterNumber, subjects);
  }
  return subjects;
}

/**
 * Si el backend tiene AI_API_KEY configurada, manda el texto del PDF a un
 * modelo compatible con la API de OpenAI (OpenAI, Gemini, Groq, OpenRouter…)
 * para que devuelva el plan estructurado. Sin clave, usa el analizador local.
 */
export async function analyzeStudyPlan(
  content: PdfDocumentContent,
  text: string,
  fileName: string,
): Promise<AnalysisResult> {
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  const baseUrl = (process.env.AI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const fallbackTitle = fileName.replace(/\.pdf$/i, '').slice(0, 100) || 'Plan de estudios';

  // En tablas con columna «MATERIAS», el análisis posicional es exacto y no
  // mezcla códigos, horas ni correlatividades.
  const table = analyzeTablePdf(content, fallbackTitle);
  if (table) {
    const titleMatch = text.match(/plan de estudios\s+de\s+([^\n]{3,80})/i);
    return {
      plan: buildPlan(titleMatch?.[1]?.trim() || fallbackTitle, table.years),
      subjectsFound: table.subjectsFound,
      engine: 'heuristic',
    };
  }

  if (!apiKey || !model || text.trim().length < 20) {
    return analyzeWithHeuristics(text, fallbackTitle);
  }

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Sos un asistente que analiza planes de estudios universitarios tabulados. ' +
              'Devolvé SOLO un JSON válido con la forma: ' +
              '{"title":"Nombre de la carrera","years":[{"number":1,"name":"1° Año","semesters":[{"name":"1° Cuatrimestre","subjects":[{"name":"Materia"}]}]}]}. ' +
              'TOMÁ ÚNICAMENTE los nombres de la columna «MATERIAS» (o «Asignaturas»). ' +
              'IGNORÁ por completo las columnas de código, horas (HS), tipos (T/P) y CORRELATIVIDAD, ' +
              'así como totales, títulos y notas al pie. ' +
              'Agrupá por años y cuatrimestres según el plan, sin inventar ni repetir materias.',
          },
          {
            role: 'user',
            content: `Archivo: ${fileName}\n\nTexto extraído del PDF:\n${text.slice(0, 28_000)}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });

    if (!response.ok) throw new Error(`ai_status_${response.status}`);
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content;
    if (!raw) throw new Error('ai_empty');

    const parsed = AiResponseSchema.parse(JSON.parse(raw));
    const yearMap = new Map<number, Map<number, StudySubject[]>>();

    for (const year of parsed.years) {
      for (const semester of year.semesters) {
        const semesterNumber =
          Number(semester.name.match(/\d/)?.[0] ?? '1') || 1;
        const subjects = bucketIn(yearMap, year.number, semesterNumber);
        for (const subject of semester.subjects) {
          const name = subject.name.trim();
          if (subjects.some((item) => item.name.toLowerCase() === name.toLowerCase())) continue;
          subjects.push({
            id: makeId('sub', [year.number, semesterNumber, name]),
            name,
            ...(subject.code ? { code: subject.code } : {}),
            status: 'pending',
          });
        }
      }
    }

    const years: StudyYear[] = Array.from(yearMap.entries()).map(
      ([number, semesters]) => ({
        id: makeId('year', [number]),
        number,
        name: `${number}° Año`,
        semesters: Array.from(semesters.entries()).map(
          ([semesterNumber, subjects]) => ({
            id: makeId('sem', [number, semesterNumber]),
            name: normalizeSemesterName(semesterNumber, 'cuatrimestre'),
            subjects,
          }),
        ),
      }),
    );

    const subjectsFound = Array.from(yearMap.values()).reduce(
      (sum, semesters) =>
        sum + Array.from(semesters.values()).reduce((acc, list) => acc + list.length, 0),
      0,
    );

    if (subjectsFound === 0) throw new Error('ai_no_subjects');

    return {
      plan: buildPlan(parsed.title || fallbackTitle, years),
      subjectsFound,
      engine: 'ai',
    };
  } catch {
    const fallback = analyzeWithHeuristics(text, fallbackTitle);
    return {
      ...fallback,
      notice: 'La IA no respondió; se usó el lector local del PDF.',
    };
  }
}
