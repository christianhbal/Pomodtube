import { inflateRawSync, inflateSync } from 'node:zlib';

const MAX_UNCOMPRESSED_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_CHARS = 60_000;

export type PdfTextItem = {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  /** 0 = horizontal, 1 = rotado hacia arriba, -1 = rotado hacia abajo. */
  dir: 0 | 1 | -1;
};

export type PdfLine = {
  y: number;
  x0: number;
  x1: number;
  width: number;
};

export type PdfDocumentContent = {
  items: PdfTextItem[];
  lines: PdfLine[];
};

type Matrix = [number, number, number, number, number, number];
type Point = { x: number; y: number };
type Segment = { x0: number; y0: number; x1: number; y1: number };

type Token =
  | { kind: 'string'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'arrayStart' }
  | { kind: 'arrayEnd' }
  | { kind: 'other' }
  | { kind: 'operator'; value: string };

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

function multiply(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4],
    a[4] * b[1] + a[5] * b[3] + b[5],
  ];
}

function translate(tx: number, ty: number): Matrix {
  return [1, 0, 0, 1, tx, ty];
}

/**
 * Extrae fragmentos de texto con coordenadas y líneas de la grilla de un PDF
 * de texto (no escaneos de imagen). Permite limitar el contenido a una columna
 * concreta, por ejemplo «MATERIAS» en un plan de estudios tabulado.
 */
export function extractPdfContent(buffer: Buffer): PdfDocumentContent {
  if (buffer.length < 8 || buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new Error('invalid_pdf');
  }

  const items: PdfTextItem[] = [];
  const lines: PdfLine[] = [];
  let offset = 0;

  while (offset < buffer.length - 9) {
    const streamIndex = buffer.indexOf('stream', offset);
    if (streamIndex < 0) break;

    let dataStart = streamIndex + 6;
    if (buffer[dataStart] === 0x0d) dataStart += 1;
    if (buffer[dataStart] === 0x0a) dataStart += 1;

    const endIndex = buffer.indexOf('endstream', dataStart);
    if (endIndex < 0) break;

    let raw = buffer.subarray(dataStart, endIndex);
    while (raw.length > 0 && (raw[raw.length - 1] === 0x0a || raw[raw.length - 1] === 0x0d)) {
      raw = raw.subarray(0, raw.length - 1);
    }

    let content: Buffer;
    try {
      content = inflateSync(raw, { maxOutputLength: MAX_UNCOMPRESSED_BYTES });
    } catch {
      try {
        content = inflateRawSync(raw, { maxOutputLength: MAX_UNCOMPRESSED_BYTES });
      } catch {
        content = raw;
      }
    }

    const text = content.toString('latin1');
    if (text.includes('BT') || text.includes(' Tj') || text.includes(' TJ')) {
      readContentStream(text, items, lines);
    }

    offset = endIndex + 9;
  }

  items.push(...extractLinkAnnotations(buffer));
  return { items, lines: dedupeLines(lines) };
}

/**
 * En planes con materias como hipervínculos (azules/subrayadas), el nombre de
 * la materia vive en el /URI de una anotación /Link, no en el content stream.
 * Se reconstruye con el /Rect del enlace para ubicarla en su fila y columna.
 */
function extractLinkAnnotations(buffer: Buffer): PdfTextItem[] {
  const raw = buffer.toString('latin1');
  const items: PdfTextItem[] = [];
  const regex = /\/Subtype\s*\/Link\b/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw))) {
    const chunk = raw.slice(match.index, match.index + 900);
    const rect = chunk.match(
      /\/Rect\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/,
    );
    const uriIndex = chunk.indexOf('/URI');
    if (!rect || uriIndex < 0) continue;

    const paren = chunk.indexOf('(', uriIndex);
    if (paren < 0) continue;
    const parsed = readLiteralString(chunk, paren);
    const name = subjectFromLinkUri(parsed.value);
    if (!name) continue;

    const x0 = Number(rect[1]);
    const y0 = Number(rect[2]);
    const x1 = Number(rect[3]);
    const y1 = Number(rect[4]);
    if (![x0, y0, x1, y1].every(Number.isFinite)) continue;

    items.push({
      text: name,
      x: Math.min(x0, x1),
      y: (y0 + y1) / 2,
      fontSize: Math.max(5, Math.abs(y1 - y0) * 0.7),
      dir: 0,
    });
  }

  return items;
}

function subjectFromLinkUri(uri: string): string | null {
  const lastSegment = uri.split('/').pop() ?? '';
  let decoded: string;
  try {
    decoded = decodeURIComponent(lastSegment.replace(/\\([()\\])/g, '$1'));
  } catch {
    decoded = lastSegment.replace(/\\([()\\])/g, '$1');
  }

  const clean = decoded
    .replace(/\.pdf$/i, '')
    .replace(/^\d+_\d*\s*/, '')
    .replace(/\s*\(\d{4}\)\s*$/, '')
    .replace(/\s*\(\d{4}-\d{4}\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (clean.length < 3 || clean.length > 120) return null;
  if (!/[A-Za-zÁÉÍÓÚÑÜáéíóúñü]{3,}/.test(clean)) return null;
  return clean;
}

/** Texto plano ordenado de arriba abajo (para el análisis sin tabla). */
export function extractPdfText(buffer: Buffer): string {
  return pdfTextFromContent(extractPdfContent(buffer));
}

export function pdfTextFromContent({ items }: PdfDocumentContent): string {
  const horizontal = items.filter((item) => item.dir === 0);
  const rows = new Map<number, PdfTextItem[]>();

  for (const item of horizontal) {
    const key = Math.round(item.y);
    let bucket = rows.get(key);
    if (!bucket) {
      bucket = [];
      rows.set(key, bucket);
    }
    bucket.push(item);
  }

  return Array.from(rows.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([, row]) =>
      row
        .sort((a, b) => a.x - b.x)
        .map((item) => item.text)
        .join(' '),
    )
    .join('\n')
    .slice(0, MAX_TEXT_CHARS);
}

function readContentStream(content: string, items: PdfTextItem[], lines: PdfLine[]): void {
  const tokens = tokenize(content);
  const operands: Token[] = [];
  let tm: Matrix = [...IDENTITY];
  let tlm: Matrix = [...IDENTITY];
  let leading = 0;
  let fontSize = 10;
  let lineWidth = 0;
  let current: Point | null = null;
  let path: Segment[] = [];

  const flushPath = () => {
    for (const segment of path) {
      if (Math.abs(segment.y1 - segment.y0) < 0.3) {
        const x0 = Math.min(segment.x0, segment.x1);
        const x1 = Math.max(segment.x0, segment.x1);
        if (x1 - x0 > 8) {
          lines.push({ y: segment.y0, x0, x1, width: lineWidth });
        }
      }
    }
    path = [];
  };

  const emit = (text: string) => {
    const clean = cleanChunk(text);
    if (!clean) return;
    items.push({
      text: clean,
      x: tm[4],
      y: tm[5],
      fontSize,
      dir: Math.abs(tm[1]) < 0.5 ? 0 : tm[1] > 0 ? 1 : -1,
    });
  };

  for (const token of tokens) {
    if (token.kind !== 'operator') {
      if (
        token.kind === 'arrayStart' &&
        operands.some((existing) => existing.kind === 'arrayStart')
      ) {
        operands.length = 0;
      }
      operands.push(token);
      if (operands.length > 512) operands.shift();
      continue;
    }

    const op = token.value;
    const numbers = () =>
      operands.filter((item): item is Extract<Token, { kind: 'number' }> => item.kind === 'number');
    const lastNumber = () => numbers().at(-1)?.value;

    switch (op) {
      case 'BT':
        tm = [...IDENTITY];
        tlm = [...IDENTITY];
        break;
      case 'Tf':
        fontSize = lastNumber() ?? fontSize;
        break;
      case 'TL':
        leading = lastNumber() ?? leading;
        break;
      case 'w':
        lineWidth = lastNumber() ?? lineWidth;
        break;
      case 'Tm': {
        const n = numbers().slice(-6).map((item) => item.value);
        if (n.length === 6) {
          tm = [n[0]!, n[1]!, n[2]!, n[3]!, n[4]!, n[5]!];
          tlm = [...tm];
        }
        break;
      }
      case 'Td':
      case 'TD': {
        const n = numbers().slice(-2).map((item) => item.value);
        if (n.length === 2) {
          tlm = multiply(translate(n[0]!, n[1]!), tlm);
          tm = [...tlm];
          if (op === 'TD') leading = -n[1]!;
        }
        break;
      }
      case 'T*': {
        tlm = multiply(translate(0, -leading), tlm);
        tm = [...tlm];
        break;
      }
      case 'Tj':
      case "'":
      case '"': {
        for (let index = operands.length - 1; index >= 0; index -= 1) {
          const item = operands[index];
          if (item?.kind === 'string') {
            emit(item.value);
            break;
          }
        }
        if (op !== 'Tj') {
          tlm = multiply(translate(0, -leading), tlm);
          tm = [...tlm];
        }
        break;
      }
      case 'TJ': {
        let start = -1;
        for (let index = operands.length - 1; index >= 0; index -= 1) {
          if (operands[index]?.kind === 'arrayStart') {
            start = index;
            break;
          }
        }
        if (start >= 0) {
          const strings: string[] = [];
          for (let i = start + 1; i < operands.length; i += 1) {
            const item = operands[i];
            if (item?.kind === 'arrayEnd') break;
            if (item?.kind === 'string') strings.push(item.value);
          }
          emit(strings.join(''));
        }
        break;
      }
      case 'm': {
        const n = numbers().slice(-2).map((item) => item.value);
        if (n.length === 2) current = { x: n[0]!, y: n[1]! };
        break;
      }
      case 'l': {
        const n = numbers().slice(-2).map((item) => item.value);
        if (n.length === 2 && current) {
          path.push({ x0: current.x, y0: current.y, x1: n[0]!, y1: n[1]! });
          current = { x: n[0]!, y: n[1]! };
        }
        break;
      }
      case 're': {
        const n = numbers().slice(-4).map((item) => item.value);
        if (n.length === 4) {
          const [x, y, w, h] = n as [number, number, number, number];
          path.push({ x0: x, y0: y, x1: x + w, y1: y });
          path.push({ x0: x, y0: y + h, x1: x + w, y1: y + h });
          path.push({ x0: x, y0: y, x1: x, y1: y + h });
          path.push({ x0: x + w, y0: y, x1: x + w, y1: y + h });
          current = { x, y };
        }
        break;
      }
      case 'h':
        if (current && path.length > 0) {
          const first = path[0]!;
          path.push({ x0: current.x, y0: current.y, x1: first.x0, y1: first.y0 });
        }
        break;
      case 'S':
      case 's':
      case 'f':
      case 'f*':
      case 'B':
      case 'b':
      case 'b*':
        flushPath();
        break;
      case 'n':
        path = [];
        break;
      default:
        break;
    }

    operands.length = 0;
  }
}

function tokenize(content: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < content.length) {
    const char = content[i];
    if (!char) break;

    if (/\s/.test(char)) {
      i += 1;
      continue;
    }

    if (char === '%') {
      const eol = content.indexOf('\n', i);
      i = eol < 0 ? content.length : eol + 1;
      continue;
    }

    if (char === '(') {
      const parsed = readLiteralString(content, i);
      tokens.push({ kind: 'string', value: parsed.value });
      i = parsed.next;
      continue;
    }

    if (char === '<') {
      if (content[i + 1] === '<') {
        const close = content.indexOf('>>', i + 2);
        i = close < 0 ? content.length : close + 2;
        tokens.push({ kind: 'other' });
        continue;
      }
      const close = content.indexOf('>', i + 1);
      if (close < 0) break;
      tokens.push({ kind: 'string', value: decodeHexString(content.slice(i + 1, close)) });
      i = close + 1;
      continue;
    }

    if (char === '[') {
      tokens.push({ kind: 'arrayStart' });
      i += 1;
      continue;
    }

    if (char === ']') {
      tokens.push({ kind: 'arrayEnd' });
      i += 1;
      continue;
    }

    if (char === '/') {
      i += 1;
      while (i < content.length && !/[\s/()<>[\]{}%]/.test(content[i] ?? '')) i += 1;
      tokens.push({ kind: 'other' });
      continue;
    }

    if (/[-+.\d]/.test(char)) {
      let raw = '';
      while (i < content.length && /[-+.\d]/.test(content[i] ?? '')) {
        raw += content[i];
        i += 1;
      }
      const value = Number(raw);
      if (Number.isFinite(value)) tokens.push({ kind: 'number', value });
      else tokens.push({ kind: 'other' });
      continue;
    }

    let raw = '';
    while (i < content.length && !/[\s/()<>[\]{}%]/.test(content[i] ?? '')) {
      raw += content[i];
      i += 1;
    }
    if (raw) tokens.push({ kind: 'operator', value: raw });
    else i += 1;
  }

  return tokens;
}

function readLiteralString(
  content: string,
  start: number,
): { value: string; next: number } {
  let depth = 1;
  let value = '';
  let i = start + 1;

  while (i < content.length && depth > 0) {
    const char = content[i];
    if (char === '\\') {
      const next = content[i + 1];
      if (next === undefined) break;
      if (next >= '0' && next <= '7') {
        let octal = next;
        let j = i + 2;
        while (j < content.length && octal.length < 3) {
          const digit = content[j];
          if (!digit || digit < '0' || digit > '7') break;
          octal += digit;
          j += 1;
        }
        value += String.fromCharCode(parseInt(octal, 8) & 0xff);
        i = j;
        continue;
      }
      const escapes: Record<string, string> = {
        n: '\n',
        r: '\r',
        t: '\t',
        b: '\b',
        f: '\f',
        '(': '(',
        ')': ')',
        '\\': '\\',
      };
      value += escapes[next] ?? next;
      i += 2;
      continue;
    }

    if (char === '(') depth += 1;
    if (char === ')') {
      depth -= 1;
      if (depth === 0) {
        i += 1;
        break;
      }
    }
    if (char !== '\n' && char !== '\r') value += char;
    i += 1;
  }

  return { value, next: i };
}

function decodeHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length < 2 || clean.length % 2 !== 0) return '';

  const bytes = Buffer.from(clean, 'hex');
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const utf16 = Buffer.from(bytes.subarray(2));
    utf16.swap16();
    return utf16.toString('utf16le');
  }
  return bytes.toString('utf8');
}

function cleanChunk(value: string): string {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
}

function dedupeLines(lines: PdfLine[]): PdfLine[] {
  const seen = new Set<string>();
  return lines.filter((line) => {
    const key = `${line.y.toFixed(1)}:${line.x0.toFixed(0)}:${line.x1.toFixed(0)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
