// Minimal reader for .xlsx (first sheet) and .csv files, so no spreadsheet library is needed.
// An .xlsx file is a zip of XML files; the browser can unpack it with DecompressionStream.

export interface Sheet { rows: string[][]; date1904: boolean }

const MAX_BYTES = 2_000_000;

export async function readSpreadsheet(name: string, buf: ArrayBuffer): Promise<Sheet> {
  if (buf.byteLength > MAX_BYTES) throw new Error('The file is larger than 2 MB. Split it into smaller files.');
  if (/\.csv$/i.test(name)) return { rows: parseCsv(decodeText(buf)), date1904: false };
  if (!/\.xlsx$/i.test(name)) throw new Error('Choose an .xlsx or .csv file. Save older .xls files as .xlsx first.');
  try {
    return await readXlsx(buf);
  } catch {
    throw new Error('This file could not be read. Is it a valid, unprotected .xlsx workbook?');
  }
}

/** UTF-8, or the Windows encoding Excel uses for plain "CSV" files. */
function decodeText(buf: ArrayBuffer): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const first = src.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].find((s) => first.includes(s)) ?? ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

async function readXlsx(buf: ArrayBuffer): Promise<Sheet> {
  const files = unzipIndex(new Uint8Array(buf));
  const xml = async (path: string) => {
    const f = files.get(path);
    if (!f) return '';
    const bytes = f.method === 0 ? f.data : new Uint8Array(await new Response(new Blob([f.data.slice()]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    // Drop namespace prefixes on tags, which some programs add.
    return new TextDecoder().decode(bytes).replace(/<(\/?)[A-Za-z0-9]+:(?=[A-Za-z])/g, '<$1');
  };

  const workbook = await xml('xl/workbook.xml');
  const sheetId = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(workbook)?.[1];
  const rels = await xml('xl/_rels/workbook.xml.rels');
  const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((r) => r.includes(`Id="${sheetId}"`));
  const target = rel && /Target="([^"]+)"/.exec(rel)?.[1];
  if (!target) throw new Error('no sheet');
  const sheet = await xml(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  if (!sheet) throw new Error('no sheet');

  const textOf = (s: string) => [...s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unescapeXml(m[1])).join('');
  const shared = [...(await xml('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));

  const rows: string[][] = [];
  for (const r of sheet.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const cells: string[] = [];
    for (const c of (r[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
      const col = ref ? [...ref].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : cells.length;
      const type = /\bt="(\w+)"/.exec(c[1])?.[1];
      const body = c[2] ?? '';
      const v = unescapeXml(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '');
      while (cells.length < col) cells.push('');
      cells[col] = type === 's' ? shared[Number(v)] ?? '' : type === 'inlineStr' ? textOf(body) : v;
    }
    rows.push(cells);
  }
  return { rows, date1904: /\bdate1904="(1|true)"/.test(workbook) };
}

function unzipIndex(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip');
  const files = new Map<string, { method: number; data: Uint8Array }>();
  let p = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const nameLen = view.getUint16(p + 28, true);
    const local = view.getUint32(p + 42, true);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    files.set(name, { method: view.getUint16(p + 10, true), data: bytes.subarray(start, start + view.getUint32(p + 20, true)) });
    p += 46 + nameLen + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return files;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescapeXml = (s: string) => s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (all, e: string) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? all);
