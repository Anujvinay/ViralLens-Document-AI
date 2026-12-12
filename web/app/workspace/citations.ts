export type Citation = { index?: number; documentId?: string; documentName: string; page: number; excerpt: string };
export type ResolvedCitation = Citation & { index: number };
export type AnswerSegment =
  | { type: 'text'; text: string }
  | { type: 'cite'; index: number; citation: ResolvedCitation };

export function resolveMessageCitations(content: string, citations: Citation[] = []) {
  const byIndex = new Map<number, ResolvedCitation>();
  if (!citations.length) return { byIndex, list: [] as ResolvedCitation[] };

  if (citations.every(c => typeof c.index === 'number' && c.index > 0)) {
    const list = citations.map(c => ({ ...c, index: c.index as number }));
    for (const c of list) byIndex.set(c.index, c);
    return { byIndex, list };
  }

  // Legacy saved messages lack stored citation indices; original filtering preserved ascending marker order.
  const seen: Record<number, true> = {};
  const markers: number[] = [];
  const re = /\[(\d+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const n = Number(m[1]);
    if (n > 0 && !seen[n]) {
      seen[n] = true;
      markers.push(n);
    }
  }
  markers.sort((a, b) => a - b);

  const list = citations.map((c, i) => {
    const inferred = typeof c.index === 'number' && c.index > 0 ? c.index : (markers[i] ?? i + 1);
    return { ...c, index: inferred };
  });
  for (const c of list) byIndex.set(c.index, c);
  return { byIndex, list };
}

export function splitAnswerSegments(content: string, byIndex: Map<number, ResolvedCitation>) {
  const segments: AnswerSegment[] = [];
  const referenced: Record<number, true> = {};
  for (const part of content.split(/(\[\d+\])/g)) {
    if (!part) continue;
    const match = /^\[(\d+)\]$/.exec(part);
    if (match) {
      const idx = Number(match[1]);
      const citation = byIndex.get(idx);
      if (citation) {
        referenced[idx] = true;
        segments.push({ type: 'cite', index: idx, citation });
        continue;
      }
    }
    segments.push({ type: 'text', text: part });
  }
  const unreferenced: ResolvedCitation[] = [];
  byIndex.forEach(c => {
    if (!referenced[c.index]) unreferenced.push(c);
  });
  return { segments, unreferenced };
}
