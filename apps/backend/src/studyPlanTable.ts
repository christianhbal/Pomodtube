import type { PdfDocumentContent, PdfLine, PdfTextItem } from './pdfText.js';
import type { StudySemester, StudySubject, StudyYear } from './studyPlanAi.js';

type Fragment = {
  text: string;
  x0: number;
  x1: number;
  y: number;
  fontSize: number;
};

type Marker = {
  kind: 'year' | 'cuat';
  number: number;
  label: string;
  y: number;
  x: number;
};

type Band = {
  yTop: number;
  yBottom: number;
  y: number;
  text: string;
  fontSize: number;
  code?: string | undefined;
};

export type TableAnalysis = {
  title: string;
  years: StudyYear[];
  subjectsFound: number;
};

const FOOTER =
  /^(total\s+(horas|de\s+horas)|t[ií]tulo\s+profile|t[ií]tulo\s+profesor|plan\s+fin|trabajo\s+final|pr[aá]ctica\s+profesional|materias\s+aprobadas|promedio|observaciones|resoluci[oó]n|facultad|universidad|carrera|plan\s+de\s+estudios)/i;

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
};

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

function estimateWidth(item: PdfTextItem): number {
  return Math.max(4, item.fontSize * 0.52 * item.text.length);
}

function toFragments(items: PdfTextItem[]): Fragment[] {
  return items
    .filter((item) => item.dir === 0)
    .map((item) => ({
      text: item.text,
      x0: item.x,
      x1: item.x + estimateWidth(item),
      y: item.y,
      fontSize: item.fontSize,
    }));
}

/**
 * Une los fragmentos de una etiqueta rotada (por ejemplo «Primer Año» o
 * «1° Cuat.») y calcula el centro vertical de la celda que rotula.
 */
function mergeRotated(items: PdfTextItem[]): { text: string; x: number; y: number }[] {
  const rotated = items.filter((item) => item.dir !== 0);
  const columns: PdfTextItem[][] = [];

  for (const item of rotated) {
    const column = columns.find(
      (candidate) =>
        candidate[0]?.dir === item.dir && Math.abs(candidate[0].x - item.x) < 5,
    );
    if (column) column.push(item);
    else columns.push([item]);
  }

  const labels: { text: string; x: number; y: number }[] = [];

  for (const column of columns) {
    const dir = column[0]!.dir;
    const sorted = column.sort((a, b) => (dir === 1 ? a.y - b.y : b.y - a.y));
    let cluster: PdfTextItem[] = [];

    const flush = () => {
      if (cluster.length === 0) return;
      const first = cluster[0]!;
      const last = cluster[cluster.length - 1]!;
      const dirValue = first.dir;
      const fontSize = first.fontSize;
      const labelText = cluster
        .map((item, index) => {
          const previous = cluster[index - 1];
          const gap =
            previous && Math.abs(item.y - previous.y) > fontSize * 0.9 ? ' ' : '';
          return gap + item.text;
        })
        .join('')
        .trim();

      if (labelText) {
        const startY = first.y;
        const endY = last.y + dirValue * Math.max(fontSize * 0.6, labelText.length * fontSize * 0.45);
        labels.push({
          text: labelText,
          x: first.x,
          y: (Math.max(startY, endY) + Math.min(startY, endY)) / 2,
        });
      }
      cluster = [];
    };

    for (const item of sorted) {
      const previous = cluster[cluster.length - 1];
      if (previous && Math.abs(item.y - previous.y) > previous.fontSize * 1.35) {
        flush();
      }
      cluster.push(item);
    }
    flush();
  }

  return labels;
}

function parseNumber(raw: string): number | null {
  const key = raw.toLowerCase().replace(/[°º.]/g, '');
  if (/^\d+$/.test(key)) return Number(key);
  return WORD_NUMBERS[key] ?? null;
}

function classifyMarker(text: string): { kind: 'year' | 'cuat'; number: number; label: string } | null {
  const clean = text.trim().replace(/\s+/g, ' ');
  const year = clean.match(
    /^(?:año|anio|year|curso|nivel)\s*[:°º.\-]?\s*([1-6ivx]+|primero|primer|segundo|tercero|tercer|cuarto|quinto|sexto)\b|(primer|segundo|tercero|tercer|cuarto|quinto|sexto)\s+año\b/i,
  );
  if (year) {
    const number = parseNumber(year[1] ?? year[2] ?? '');
    if (number) return { kind: 'year', number, label: `${number}° Año` };
  }

  const cuat = clean.match(
    /^(?:(primer|segundo|tercer|cuarto|\d{1,2}[°º]?|[ivx]+)\s+)?(cuat|cuatrimestre|semestre|trimestre)\.?\b|^(cuat|cuatrimestre|semestre)\s*[:°º.\-]?\s*(\d{1,2})\b/i,
  );
  if (cuat) {
    const number =
      parseNumber(cuat[1] ?? cuat[4] ?? '') ??
      Number(clean.match(/\d+/)?.[0] ?? '1');
    if (number >= 1 && number <= 20) {
      const source = cuat[2] ?? cuat[3] ?? '';
      const label = `${number}° ${/semestre/i.test(source) ? 'Semestre' : 'Cuatrimestre'}`;
      return { kind: 'cuat', number, label };
    }
  }

  return null;
}

function cleanSubject(text: string): { name: string; code?: string } | null {
  let value = text
    .replace(/^[\s|·•▪◦\-–—*]+/, '')
    .replace(/\s*\|\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  value = value.replace(/^(?:\d{1,2}\s*[.°º)\-]|[•▪◦\-–—*])\s*/, '').trim();

  let code: string | undefined;
  const codeMatch = value.match(/^([A-Z]{2,8}[-_.]?\d{2,4}[A-Z]?)\s*[-–:.)]?\s+(.+)$/);
  if (codeMatch?.[1] && codeMatch[2]) {
    code = codeMatch[1];
    value = codeMatch[2].trim();
  }

  value = value
    .replace(/\s*[-–|]?\s*\(?\d{1,3}\s*(?:hs?\.?|horas?|cr[eé]ditos?|credits?|h)\s*\)?\s*$/i, '')
    .replace(/^["'«»]+|["'«»]+$/g, '')
    .trim();

  if (value.length < 3 || value.length > 120) return null;
  if (!/[A-Za-zÁÉÍÓÚÑÜáéíóúñü]{3,}/.test(value)) return null;
  if (/^[\d\s.,:/\-]+$/.test(value)) return null;
  if (FOOTER.test(value)) return null;
  if (/^(?:www\.|http|@)/i.test(value)) return null;

  return { name: value, ...(code ? { code } : {}) };
}

function normalizedName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function editDistance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = prev[0] ?? 0;
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const up = prev[j] ?? 0;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min((prev[j] ?? 0) + 1, prev[j - 1]! + 1, diagonal + cost);
      diagonal = up;
    }
  }
  return prev[b.length] ?? 0;
}

function isSameSubject(a: string, b: string): boolean {
  const left = normalizedName(a);
  const right = normalizedName(b);
  if (!left || !right) return false;
  if (left === right || left.includes(right) || right.includes(left)) return true;
  const max = Math.max(left.length, right.length);
  if (max < 12) return false;
  return editDistance(left, right) / max <= 0.12;
}

function groupCloseLines(
  lines: PdfLine[],
  tolerance = 2,
): { y: number; minX0: number }[] {
  const sorted = [...lines].sort((a, b) => b.y - a.y);
  const groups: { ys: number[]; minX0: number }[] = [];

  for (const line of sorted) {
    const group = groups.find(
      (candidate) => Math.abs(candidate.ys[0]! - line.y) <= tolerance,
    );
    if (group) {
      group.ys.push(line.y);
      group.minX0 = Math.min(group.minX0, line.x0);
    } else {
      groups.push({ ys: [line.y], minX0: line.x0 });
    }
  }

  return groups.map((group) => ({
    y: group.ys.reduce((sum, value) => sum + value, 0) / group.ys.length,
    minX0: group.minX0,
  }));
}

function uniqueSortedYs(lines: PdfLine[], colLeft: number, colRight: number): PdfLine[] {
  const byY = new Map<number, PdfLine>();
  for (const line of lines) {
    const overlap = Math.min(line.x1, colRight) - Math.max(line.x0, colLeft);
    if (overlap < 12) continue;
    const key = Math.round(line.y);
    const existing = byY.get(key);
    if (!existing || line.width > existing.width) byY.set(key, line);
  }
  return Array.from(byY.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([, line]) => line);
}

function buildBands(
  fragments: Fragment[],
  rowLines: PdfLine[],
  headerY: number,
): Band[] {
  const eligible = fragments.filter(
    (fragment) =>
      Math.abs(fragment.y - headerY) > 6 &&
      fragment.text.trim().length > 0,
  );

  const bands = new Map<string, Band>();
  // Primero los fragmentos de texto normal (mayor fuente) y después los de
  // enlaces, para que un link no duplique ni reemplace el nombre impreso.
  for (const fragment of [...eligible].sort((a, b) => b.fontSize - a.fontSize)) {
    let yTop: number | null = null;
    let yBottom: number | null = null;

    for (const line of rowLines) {
      if (line.y >= fragment.y - 3 && (yTop === null || line.y < yTop)) yTop = line.y;
      if (line.y <= fragment.y + 3 && (yBottom === null || line.y > yBottom)) yBottom = line.y;
    }

    if (yTop === null) yTop = fragment.y + 7;
    if (yBottom === null) yBottom = fragment.y - 7;
    if (yTop - yBottom < 2 || yTop - yBottom > 40) {
      yTop = fragment.y + 7;
      yBottom = fragment.y - 7;
    }

    const key = `${Math.round(yTop)}:${Math.round(yBottom)}`;
    const existing = bands.get(key);
    if (existing) {
      if (isSameSubject(existing.text, fragment.text)) continue;
      existing.text += ` ${fragment.text}`;
      existing.y = (existing.y + fragment.y) / 2;
    } else {
      bands.set(key, {
        yTop,
        yBottom,
        y: fragment.y,
        text: fragment.text,
        fontSize: fragment.fontSize,
      });
    }
  }

  const result: Band[] = [];
  for (const band of Array.from(bands.values()).sort((a, b) => b.y - a.y)) {
    const clean = cleanSubject(band.text.replace(/\s+/g, ' ').trim());
    if (clean) result.push({ ...band, text: clean.name, code: clean.code });
  }
  return result;
}

/** Elige líneas de corte entre dos marcadores consecutivos. */
function pickSplitYs(
  markers: Marker[],
  ys: number[],
  minY: number,
  maxY: number,
): number[] {
  const splits: number[] = [];
  for (let i = 0; i < markers.length - 1; i += 1) {
    const high = markers[i]!.y;
    const low = markers[i + 1]!.y;
    const midpoint = (high + low) / 2;
    const inRange = ys.filter(
      (y) =>
        y <= maxY - 3 &&
        y >= minY + 3 &&
        !splits.includes(y) &&
        y <= high + 4 &&
        y >= low - 4,
    );
    const candidates =
      inRange.length > 0
        ? inRange
        : ys.filter(
            (y) => y <= maxY - 3 && y >= minY + 3 && !splits.includes(y),
          );
    if (candidates.length === 0) continue;
    const best = candidates.reduce((current, candidate) =>
      Math.abs(candidate - midpoint) < Math.abs(current - midpoint) ? candidate : current,
    );
    splits.push(best);
  }
  return splits.sort((a, b) => b - a);
}

function sliceByBoundaries<T extends { y: number }>(
  items: T[],
  boundaries: number[],
): T[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y);
  const groups: T[][] = [];
  let start = 0;

  for (const boundary of boundaries) {
    const next = sorted.findIndex((item, index) => index >= start && item.y <= boundary);
    groups.push(sorted.slice(start, next < 0 ? sorted.length : next));
    if (next < 0) start = sorted.length;
    else start = next;
  }
  groups.push(sorted.slice(start));
  return groups;
}

/**
 * Analiza PDFs tabulados detectando la columna «MATERIAS» por posición X.
 * Ignora código, horas, tipos y correlatividades, y respeta los bloques de
 * año y cuatrimestre (incluidas etiquetas rotadas en la columna izquierda).
 */
export function analyzeTablePdf(
  content: PdfDocumentContent,
  fallbackTitle: string,
): TableAnalysis | null {
  const fragments = toFragments(content.items);
  const header = fragments.find((fragment) =>
    /^(materias?|asignaturas?)$/i.test(fragment.text.trim()),
  );
  if (!header) return null;

  const sameRow = fragments.filter(
    (fragment) => Math.abs(fragment.y - header.y) < 8 && fragment.x0 > header.x1,
  );
  const nextHeader = sameRow.sort((a, b) => a.x0 - b.x0)[0];
  const codHeader = fragments.find(
    (fragment) =>
      Math.abs(fragment.y - header.y) < 8 &&
      fragment.x1 < header.x0 &&
      /^(cod(igo)?|c[oó]digo)$/i.test(fragment.text.trim()),
  );

  // El encabezado «MATERIAS» suele estar centrado, así que el punto medio con
  // «COD» cortaría nombres cortos. Se toma el x0 más repetido de la columna.
  const leftBound = codHeader ? codHeader.x0 : 0;
  const rightBound = nextHeader ? nextHeader.x0 : header.x0 + 300;
  const x0Counts = new Map<number, number>();
  for (const fragment of fragments) {
    if (
      Math.abs(fragment.y - header.y) > 6 &&
      fragment.x0 >= leftBound &&
      fragment.x0 < rightBound
    ) {
      const key = Math.round(fragment.x0);
      x0Counts.set(key, (x0Counts.get(key) ?? 0) + 1);
    }
  }
  let modalX0: number | null = null;
  let bestCount = 0;
  for (const [x0, count] of x0Counts) {
    if (count > bestCount) {
      bestCount = count;
      modalX0 = x0;
    }
  }

  const colLeft = modalX0 !== null ? modalX0 - 3 : (codHeader?.x1 ?? header.x0 - 8);
  const colRight = rightBound - 3;

  const columnFragments = fragments.filter(
    (fragment) =>
      fragment.x0 >= colLeft &&
      fragment.x0 <= colRight &&
      Math.abs(fragment.y - header.y) > 6,
  );
  if (columnFragments.length === 0) return null;

  const rowLines = uniqueSortedYs(content.lines, colLeft, colRight);
  const bands = buildBands(columnFragments, rowLines, header.y);
  if (bands.length === 0) return null;

  const markers: Marker[] = [
    ...mergeRotated(content.items),
    ...fragments
      .filter((fragment) => Math.abs(fragment.y - header.y) > 6)
      .map((fragment) => ({
        text: fragment.text,
        x: fragment.x0,
        y: fragment.y,
      })),
  ]
    .map((entry) => {
      const classified = classifyMarker(entry.text);
      return classified ? { ...classified, x: entry.x, y: entry.y } : null;
    })
    .filter((marker): marker is Marker => marker !== null)
    .sort((a, b) => b.y - a.y);

  const yearMarkers = markers.filter((marker) => marker.kind === 'year');
  const cuatMarkers = markers.filter((marker) => marker.kind === 'cuat');
  const allYs = rowLines.map((line) => Math.round(line.y));
  const topY = bands[0]!.yTop;
  const bottomY = bands[bands.length - 1]!.yBottom;
  const semestreWord = cuatMarkers.some((marker) => /semestre/i.test(marker.label))
    ? 'Semestre'
    : 'Cuatrimestre';

  // Separadores de bloque: en estas planillas las líneas que cierran un año o
  // un cuatrimestre se extienden más a la izquierda que las líneas de fila.
  // La extensión mínima corresponde al año; la siguiente, al cuatrimestre.
  const crossingLines = content.lines.filter(
    (line) => line.x1 > colRight - 30 && line.y < topY - 1 && line.y > bottomY - 1,
  );
  const rowX0Counts = new Map<number, number>();
  for (const line of crossingLines) {
    const key = Math.round(line.x0);
    rowX0Counts.set(key, (rowX0Counts.get(key) ?? 0) + 1);
  }
  let modalRowX0: number | null = null;
  let bestRowCount = 0;
  for (const [x0, count] of rowX0Counts) {
    if (count > bestRowCount) {
      bestRowCount = count;
      modalRowX0 = x0;
    }
  }

  const blockGroups = groupCloseLines(
    crossingLines.filter(
      (line) =>
        modalRowX0 !== null &&
        line.x0 < modalRowX0 - 5 &&
        line.x0 < colLeft - 20,
    ),
  );
  const minBlockX = blockGroups.length
    ? Math.min(...blockGroups.map((group) => group.minX0))
    : Infinity;
  const yearCutYs = blockGroups
    .filter((group) => group.minX0 <= minBlockX + 3)
    .map((group) => Math.round(group.y))
    .sort((a, b) => b - a);
  const cuatCutYs = blockGroups
    .filter((group) => group.minX0 <= minBlockX + 25)
    .map((group) => Math.round(group.y))
    .sort((a, b) => b - a);

  // Todo lo que queda debajo del último separador de año son totales,
  // optativas o notas al pie, no materias del cuatrimestre.
  const tableBottom = yearCutYs.length ? Math.min(...yearCutYs) : bottomY;
  const tableBands = bands.filter((band) => band.y > tableBottom + 2);
  if (tableBands.length === 0) return null;

  let cuatBoundaries = cuatCutYs.filter((y) => y > tableBottom + 2);
  if (cuatBoundaries.length < 1 && cuatMarkers.length > 1) {
    cuatBoundaries = pickSplitYs(cuatMarkers, allYs, tableBottom, topY);
  }

  let yearBoundaries = yearCutYs.filter((y) => y > tableBottom + 2);
  if (yearBoundaries.length < 1 && yearMarkers.length > 1) {
    const pool = cuatBoundaries.length > 0 ? cuatBoundaries : allYs;
    yearBoundaries = pickSplitYs(yearMarkers, pool, tableBottom, topY);
  }

  const toSemester = (
    cuatGroup: Band[],
    yearNumber: number,
    cuatIndex: number,
  ): StudySemester => {
    const subjects: StudySubject[] = [];
    for (const band of [...cuatGroup].sort((a, b) => b.fontSize - a.fontSize)) {
      if (subjects.some((existing) => isSameSubject(existing.name, band.text))) continue;
      subjects.push({
        id: makeId('sub', [yearNumber, cuatIndex + 1, band.text]),
        name: band.text,
        status: 'pending',
      });
    }
    return {
      id: makeId('sem', [yearNumber, cuatIndex + 1]),
      name: `${cuatIndex + 1}° ${semestreWord}`,
      subjects,
    };
  };

  let years: StudyYear[];

  if (cuatBoundaries.length > 0) {
    const cuatGroups = sliceByBoundaries(tableBands, cuatBoundaries).filter(
      (group) => group.length > 0,
    );
    const groupedByYear = sliceByBoundaries(
      cuatGroups.map((group) => ({ y: group[0]?.y ?? 0, group })),
      yearBoundaries,
    ).filter((entry) => entry.length > 0);

    years = groupedByYear.map((entry, yearIndex) => {
      const yearNumber = yearMarkers[yearIndex]?.number ?? yearIndex + 1;
      return {
        id: makeId('year', [yearNumber]),
        number: yearNumber,
        name: `${yearNumber}° Año`,
        semesters: entry.map((item, cuatIndex) =>
          toSemester(item.group, yearNumber, cuatIndex),
        ),
      };
    });
  } else {
    const yearGroups = sliceByBoundaries(tableBands, yearBoundaries);
    years = yearGroups.map((group, yearIndex) => {
      const yearNumber = yearMarkers[yearIndex]?.number ?? yearIndex + 1;
      const yearTop = group[0]?.yTop ?? topY;
      const yearBottom = group[group.length - 1]?.yBottom ?? tableBottom;
      const mid = (yearTop + yearBottom) / 2;
      const candidates = allYs.filter((y) => y <= yearTop - 3 && y >= yearBottom + 3);
      const split = candidates.length
        ? [
            candidates.reduce((current, candidate) =>
              Math.abs(candidate - mid) < Math.abs(current - mid) ? candidate : current,
            ),
          ]
        : [];
      const cuatGroups = sliceByBoundaries(group, split);
      return {
        id: makeId('year', [yearNumber]),
        number: yearNumber,
        name: yearMarkers[yearIndex]?.label ?? `${yearNumber}° Año`,
        semesters: cuatGroups.map((cuatGroup, cuatIndex) =>
          toSemester(cuatGroup, yearNumber, cuatIndex),
        ),
      };
    });
  }

  const subjectsFound = years.reduce(
    (sum, year) =>
      sum + year.semesters.reduce((acc, semester) => acc + semester.subjects.length, 0),
    0,
  );

  if (subjectsFound === 0) return null;

  return {
    title: fallbackTitle,
    years,
    subjectsFound,
  };
}
