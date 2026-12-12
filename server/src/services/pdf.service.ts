import crypto from 'node:crypto';
import type { PageText, PdfTextItem } from '../types/domain.js';

export function cleanUntrustedText(text: string): string {
  return text
    .replace(/\u0000/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Reconstructs row and table-column structure from pdf.js text item geometry. */
export function extractPdfPageText(items: PdfTextItem[]): string {
  const valid = items.filter(i => typeof i?.str === 'string' && (i.str.length > 0 || i.hasEOL));
  if (!valid.length) return '';

  const positioned = valid.filter(
    i =>
      Array.isArray(i.transform) &&
      i.transform.length >= 6 &&
      Number.isFinite(i.transform[4]) &&
      Number.isFinite(i.transform[5])
  );
  if (positioned.length < valid.length * 0.5) {
    return valid.map(i => i.str || '').join(' ');
  }

  const sorted = [...positioned].sort((a, b) => b.transform![5] - a.transform![5] || a.transform![4] - b.transform![4]);
  const rows: Array<{ y: number; items: Array<{ str: string; x: number; w: number }> }> = [];

  for (const item of sorted) {
    const str = item.str || '';
    if (!str.trim()) continue;
    const x = item.transform![4];
    const y = item.transform![5];
    const w = typeof item.width === 'number' && Number.isFinite(item.width) && item.width >= 0 ? item.width : 0;
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - y) <= 3.5) {
      last.items.push({ str, x, w });
    } else {
      rows.push({ y, items: [{ str, x, w }] });
    }
  }

  return rows
    .map(row => {
      row.items.sort((a, b) => a.x - b.x);
      let line = '';
      for (let i = 0; i < row.items.length; i++) {
        const cur = row.items[i];
        if (i === 0) {
          line = cur.str;
          continue;
        }
        const prev = row.items[i - 1];
        const gap = cur.x - (prev.x + prev.w);
        if (/\s$/.test(line) || /^\s/.test(cur.str)) line += cur.str;
        else if (prev.w > 0 && gap <= 1.2) line += cur.str;
        else if (prev.w > 0 && gap >= 14) line += ` | ${cur.str}`;
        else line += ` ${cur.str}`;
      }
      return line.trim();
    })
    .filter(Boolean)
    .join('\n');
}

export function chunkPages(pages: PageText[], size = 1200, overlap = 180): Array<{ page: number; text: string }> {
  const chunks: Array<{ page: number; text: string }> = [];
  for (const page of pages) {
    const text = cleanUntrustedText(page.text);
    if (!text) continue;
    let start = 0;
    while (start < text.length) {
      let end = Math.min(text.length, start + size);
      if (end < text.length) {
        const minSplit = start + Math.floor(size * 0.7);
        const nl = text.lastIndexOf('\n', end);
        const sp = text.lastIndexOf(' ', end);
        if (nl >= minSplit) end = nl;
        else if (sp >= minSplit) end = sp;
      }
      const slice = text.slice(start, end).trim();
      if (slice) chunks.push({ page: page.page, text: slice });
      if (end >= text.length) break;

      let nextStart = Math.max(start + 1, end - overlap);
      if (nextStart > start + 1 && /\S/.test(text[nextStart - 1] || '') && /\S/.test(text[nextStart] || '')) {
        const nl = text.indexOf('\n', nextStart);
        const sp = text.indexOf(' ', nextStart);
        if (nl !== -1 && nl < end) nextStart = nl + 1;
        else if (sp !== -1 && sp < end) nextStart = sp + 1;
      }
      start = nextStart;
    }
  }
  return chunks;
}

export function sha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}
