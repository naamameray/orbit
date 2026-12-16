/**
 * Reads dates out of files of many kinds and turns them into calendar items.
 * Text-based formats are read here; PDF text comes from a reader that runs
 * in a web view (see PdfReader), and is handed in as lines.
 */
import { strFromU8, unzipSync } from 'fflate';
import { parseIcs } from './ics';

export interface FoundItem {
  title: string;
  date: string;
  time?: string;
  /** The line it came from, to show when the title is unclear. */
  source: string;
}

export type FileKind = 'ics' | 'text' | 'csv' | 'docx' | 'xlsx' | 'pdf' | 'image' | 'unknown';

export function fileKind(name: string, mime?: string | null): FileKind {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'ics' || mime === 'text/calendar') return 'ics';
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (ext === 'xlsx') return 'xlsx';
  if (ext === 'csv' || ext === 'tsv') return 'csv';
  if (['txt', 'md', 'text', 'log'].includes(ext) || mime?.startsWith('text/')) return 'text';
  if (['png', 'jpg', 'jpeg', 'heic', 'webp', 'gif'].includes(ext) || mime?.startsWith('image/')) return 'image';
  return 'unknown';
}

/* ---------- bytes → text ---------- */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2]) & 63) << 6) | (B64.indexOf(clean[i + 3]) & 63);
    out[o++] = (n >> 16) & 255;
    if (i + 2 < clean.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < clean.length) out[o++] = n & 255;
  }
  return out.subarray(0, o);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return s;
}

/** UTF-8, or Windows-1255 (Hebrew files saved by older Excel and Notepad). */
export function decodeText(bytes: Uint8Array): string {
  const utf8 = strFromU8(bytes);
  const broken = (utf8.match(/�/g) ?? []).length;
  if (broken === 0 || broken < utf8.length / 200) return utf8.replace(/^﻿/, '');
  let s = '';
  for (const b of bytes) {
    if (b < 0x80) s += String.fromCharCode(b);
    else if (b >= 0xe0 && b <= 0xfa) s += String.fromCharCode(0x5d0 + b - 0xe0);
    else if (b === 0x96 || b === 0x97) s += '–';
    else s += ' ';
  }
  return s;
}

const decodeXml = (s: string) =>
  s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&');

const xmlText = (xml: string) => decodeXml(xml.replace(/<[^>]+>/g, ''));

/** Word: paragraphs become lines; each table row becomes one line with its cells. */
export function docxLines(bytes: Uint8Array): string[] {
  const files = unzipSync(bytes, { filter: (f) => f.name === 'word/document.xml' });
  const xml = strFromU8(files['word/document.xml'] ?? new Uint8Array());
  const withTables = xml.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, (tbl) =>
    (tbl.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) ?? [])
      .map((row) =>
        (row.match(/<w:tc>[\s\S]*?<\/w:tc>/g) ?? [])
          .map((cell) => xmlText(cell.replace(/<\/w:p>/g, ' ')).trim())
          .filter(Boolean)
          .join(' · '),
      )
      .map((line) => `<w:p><w:t>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:p>`)
      .join(''),
  );
  return withTables
    .replace(/<w:tab\/>/g, ' ')
    .split(/<\/w:p>/)
    .map((p) => xmlText(p).replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Excel serial day number → d/m/yyyy. */
function excelDate(serial: number): string {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial + 1e-9) * 86400000);
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
}

/** Excel serial fraction of a day → HH:MM. */
function excelTime(fraction: number): string {
  const mins = Math.round(fraction * 24 * 60);
  return `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

/** Built-in Excel number formats that are dates or times. */
const DATE_FORMATS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57]);
const TIME_FORMATS = new Set([18, 19, 20, 21, 45, 46, 47]);

/** Excel: every row of every sheet becomes one line with its cells. */
export function xlsxLines(bytes: Uint8Array): string[] {
  const files = unzipSync(bytes, { filter: (f) => /^xl\/(sharedStrings|styles)\.xml$|^xl\/worksheets\/sheet\d+\.xml$/.test(f.name) });
  const shared = (strFromU8(files['xl/sharedStrings.xml'] ?? new Uint8Array()).match(/<si>[\s\S]*?<\/si>/g) ?? []).map(xmlText);
  // Which cell styles show a date or a time.
  const styles = strFromU8(files['xl/styles.xml'] ?? new Uint8Array());
  const custom = new Map<number, string>();
  for (const m of styles.matchAll(/<numFmt [^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) custom.set(Number(m[1]), decodeXml(m[2]));
  const xfs = (/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1].match(/<xf [^>]*>/g) ?? []).map((xf) => Number(/numFmtId="(\d+)"/.exec(xf)?.[1] ?? 0));
  const styleKind = (s: number): 'date' | 'time' | undefined => {
    const id = xfs[s];
    if (id === undefined) return undefined;
    if (DATE_FORMATS.has(id)) return 'date';
    if (TIME_FORMATS.has(id)) return 'time';
    const code = (custom.get(id) ?? '').replace(/"[^"]*"|\[[^\]]*\]/g, '').toLowerCase();
    if (/[dy]/.test(code)) return 'date';
    if (/h/.test(code)) return 'time';
    return undefined;
  };

  const sheets = Object.keys(files).filter((n) => n.startsWith('xl/worksheets/')).sort();
  const lines: string[] = [];
  for (const name of sheets) {
    const xml = strFromU8(files[name]);
    for (const row of xml.match(/<row[ >][\s\S]*?<\/row>/g) ?? []) {
      const cells: string[] = [];
      for (const c of row.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) ?? []) {
        const attrs = /<c ([^>]*?)\/?>/.exec(c)?.[1] ?? '';
        const type = /\bt="(\w+)"/.exec(attrs)?.[1];
        const style = Number(/\bs="(\d+)"/.exec(attrs)?.[1] ?? 0);
        const v = /<v>([\s\S]*?)<\/v>/.exec(c)?.[1];
        let text = '';
        if (type === 's' && v !== undefined) text = shared[Number(v)] ?? '';
        else if (type === 'inlineStr') text = xmlText(/<is>([\s\S]*?)<\/is>/.exec(c)?.[1] ?? '');
        else if (v !== undefined) {
          const n = Number(v);
          const kind = styleKind(style);
          if (kind === 'date' && n > 20000 && n < 80000) text = excelDate(n) + (n % 1 ? ' ' + excelTime(n % 1) : '');
          else if (kind === 'time' && n >= 0 && n < 1) text = excelTime(n);
          else text = decodeXml(v);
        }
        if (text.trim()) cells.push(text.trim());
      }
      if (cells.length) lines.push(cells.join(' · '));
    }
  }
  return lines;
}

/** CSV/TSV: one line per row, cells joined. */
export function csvLines(text: string): string[] {
  const rows = text.split(/\r?\n/).filter((l) => l.trim());
  const sep = [',', '\t', ';'].sort((a, b) => (rows[0]?.split(b).length ?? 0) - (rows[0]?.split(a).length ?? 0))[0];
  const split = (row: string) => {
    const cells: string[] = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"' && quoted && row[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = !quoted;
      else if (ch === sep && !quoted) { cells.push(cur); cur = ''; }
      else cur += ch;
    }
    cells.push(cur);
    return cells;
  };
  return rows.map((r) => split(r).map((c) => c.trim()).filter(Boolean).join(' · '));
}

/* ---------- text → dated items ---------- */

const pad = (n: number) => String(n).padStart(2, '0');

const HE_MONTHS: Record<string, number> = {
  ינואר: 1, פברואר: 2, מרץ: 3, מרס: 3, אפריל: 4, מאי: 5, יוני: 6, יולי: 7, אוגוסט: 8, ספטמבר: 9, אוקטובר: 10, נובמבר: 11, דצמבר: 12,
};
const EN_MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
const HE = Object.keys(HE_MONTHS).join('|');
const EN = '(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?';

interface DateHit {
  start: number;
  end: number;
  day: number;
  month: number;
  year?: number;
}

const DATE_PATTERNS: { re: RegExp; read: (m: RegExpExecArray) => Omit<DateHit, 'start' | 'end'> }[] = [
  // 2026-12-15
  { re: /(?<!\d)(20\d\d)-(\d{1,2})-(\d{1,2})(?!\d)/g, read: (m) => ({ year: +m[1], month: +m[2], day: +m[3] }) },
  // 15/12/2026, 15.12.26, 15-12-2026
  { re: /(?<![\d.:/])(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})(?![\d:]|\.\d)/g, read: (m) => ({ day: +m[1], month: +m[3], year: +m[4] < 100 ? 2000 + +m[4] : +m[4] }) },
  // 15/12, 15.12 (not a time like 9:30, not a decimal like 3.5 points)
  { re: /(?<![\d.:/₪$])(\d{1,2})([./])(\d{1,2})(?![\d:%]|[./]\d)(?!\s*(?:נק|נקודות|%|ש"ח|₪|שעות|ש'))/g, read: (m) => ({ day: +m[1], month: +m[3] }) },
  // 15 בדצמבר 2026, ה-15 לדצמבר
  { re: new RegExp(`(?<!\\d)(\\d{1,2})\\s*(?:ב|ל|-|ב-)?\\s*(${HE})(?:\\s*,?\\s*(20\\d\\d))?`, 'g'), read: (m) => ({ day: +m[1], month: HE_MONTHS[m[2]], year: m[3] ? +m[3] : undefined }) },
  // 15 December 2026
  { re: new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(${EN})(?:\\s*,?\\s*(20\\d\\d))?`, 'gi'), read: (m) => ({ day: +m[1], month: EN_MONTHS[m[2].slice(0, 3).toLowerCase()], year: m[3] ? +m[3] : undefined }) },
  // December 15, 2026
  { re: new RegExp(`\\b(${EN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:\\s*,?\\s*(20\\d\\d))?`, 'gi'), read: (m) => ({ day: +m[2], month: EN_MONTHS[m[1].slice(0, 3).toLowerCase()], year: m[3] ? +m[3] : undefined }) },
];

function findDates(line: string): DateHit[] {
  const hits: DateHit[] = [];
  for (const { re, read } of DATE_PATTERNS) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      const start = m.index;
      const end = start + m[0].length;
      if (hits.some((h) => start < h.end && end > h.start)) continue;
      const v = read(m);
      if (v.month >= 1 && v.month <= 12 && v.day >= 1 && v.day <= 31) hits.push({ start, end, ...v });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

const TIME_RE = /(?<![\d./])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g;

function validIso(y: number, m: number, d: number): string | null {
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  const dt = new Date(`${iso}T12:00:00`);
  return dt.getMonth() + 1 === m && dt.getDate() === d ? iso : null;
}

/** A date without a year: the one nearest to today, leaning ahead (a syllabus covers the coming months). */
function withYear(hit: DateHit, today: string): string | null {
  if (hit.year) return validIso(hit.year, hit.month, hit.day);
  const y = Number(today.slice(0, 4));
  const candidates = [y - 1, y, y + 1].map((yy) => validIso(yy, hit.month, hit.day)).filter((x): x is string => !!x);
  const t = new Date(`${today}T12:00:00`).getTime();
  const score = (iso: string) => {
    const days = (new Date(`${iso}T12:00:00`).getTime() - t) / 86400000;
    return days >= -90 ? Math.abs(days) : Math.abs(days) * 3;
  };
  return candidates.sort((a, b) => score(a) - score(b))[0] ?? null;
}

// Day names only after "יום" ("תרגיל שני" is the second exercise, "מועד א׳" is not Sunday).
const DAY_WORDS = /(?:^|\s)(?:יום\s+(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שבת|[אבגדהו]['׳]))(?=\s|$|[,·|])|\b(?:sun|mon|tue|wed|thu|fri|sat)(?:day)?\.?(?=\s|$|,)/gi;
const NOISE = /(?:^|\s)(?:תאריך|תאריכים|בתאריך|עד|עד ה[-־]?|ב[-־]|ה[-־]|בשעה|שעה|date|due|on|at)(?=\s|$|:)/gi;

function cleanTitle(s: string): string {
  return s
    .replace(DAY_WORDS, ' ')
    .replace(NOISE, ' ')
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/\s*[·|,;:–—-]+\s*(?=[·|,;:–—-]|$)/g, ' ')
    .replace(/^[\s·|,;:–—\-.)]+|[\s·|,;:–—\-.(]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const meaningful = (s: string) => (s.match(/[\p{L}]/gu) ?? []).length >= 2;

/**
 * Every date found in the lines, with a title from the text around it.
 * A line with several dates gives several items, each titled by the text before it.
 * A line with a date and nothing else takes its title from the heading above.
 */
export function findDatedItems(lines: string[], today: string): FoundItem[] {
  const out: FoundItem[] = [];
  let heading = '';
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const hits = findDates(line);
    if (!hits.length) {
      // Remember short lines as headings for the lines below.
      if (meaningful(line) && line.length <= 80) heading = cleanTitle(line);
      continue;
    }
    const times = [...line.matchAll(TIME_RE)].map((m) => ({ at: m.index ?? 0, value: `${pad(+m[1])}:${m[2]}` }));
    const withoutAll = cleanTitle(
      [...hits].reverse().reduce((s, h) => s.slice(0, h.start) + ' ' + s.slice(h.end), line).replace(TIME_RE, ' '),
    );
    hits.forEach((h, i) => {
      const date = withYear(h, today);
      if (!date) return;
      let title = withoutAll;
      if (hits.length > 1) {
        const before = cleanTitle(line.slice(i === 0 ? 0 : hits[i - 1].end, h.start).replace(TIME_RE, ' '));
        const after = cleanTitle(line.slice(h.end, hits[i + 1]?.start ?? line.length).replace(TIME_RE, ' '));
        title = meaningful(before) ? before : meaningful(after) ? after : withoutAll;
      }
      if (!meaningful(title)) title = heading || 'אירוע מהקובץ';
      // The time closest after the date, else any time on the line.
      const time = (times.find((x) => x.at >= h.end && (hits[i + 1] ? x.at < hits[i + 1].start : true)) ?? (hits.length === 1 ? times[0] : undefined))?.value;
      out.push({ title: title.slice(0, 90), date, time, source: line.slice(0, 200) });
    });
  }
  const seen = new Set<string>();
  return out.filter((x) => {
    const k = `${x.date}|${x.title}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* ---------- one entry point ---------- */

export type ReadResult = { items: FoundItem[] } | { needsPdf: true } | { error: string };

export function readFile(name: string, mime: string | null | undefined, bytes: Uint8Array, today: string): ReadResult {
  const kind = fileKind(name, mime);
  try {
    switch (kind) {
      case 'ics':
        return {
          items: parseIcs(decodeText(bytes)).map((e) => ({ title: e.summary || 'אירוע', date: e.date, time: e.time, source: e.summary })),
        };
      case 'pdf':
        return { needsPdf: true };
      case 'docx':
        return { items: findDatedItems(docxLines(bytes), today) };
      case 'xlsx':
        return { items: findDatedItems(xlsxLines(bytes), today) };
      case 'csv':
        return { items: findDatedItems(csvLines(decodeText(bytes)), today) };
      case 'image':
        return { error: 'תמונות עוד לא נתמכות. אפשר לשמור את המסמך כ־PDF או כ־Word ולנסות שוב.' };
      case 'text':
        return { items: findDatedItems(decodeText(bytes).split(/\r?\n/), today) };
      default: {
        // Unknown extension: try it as text.
        const text = decodeText(bytes);
        if ((text.match(/[\x00-\x08]/g) ?? []).length > 20) {
          return { error: 'את סוג הקובץ הזה עוד אי אפשר לקרוא. נתמכים: PDF, Word ‏(docx), Excel ‏(xlsx), CSV, טקסט ולוח שנה ‏(ics).' };
        }
        return { items: findDatedItems(text.split(/\r?\n/), today) };
      }
    }
  } catch {
    return { error: 'לא הצלחתי לקרוא את הקובץ. אולי הוא פגום או מוגן בסיסמה.' };
  }
}
