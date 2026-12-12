import { describe, expect, it } from 'vitest';
import { resolveMessageCitations, splitAnswerSegments } from './citations.js';

describe('frontend citation resolver', () => {
  it('maps previously saved conversations with non-consecutive [2] and [4] markers without stored indices', () => {
    const legacyCitations = [
      { documentId: 'd1', documentName: 'Policy.pdf', page: 2, excerpt: 'Sick leave is 12 days.' },
      { documentId: 'd2', documentName: 'Travel.pdf', page: 6, excerpt: 'Claims due in 15 days.' }
    ];
    const content = 'Claims are due in 15 days [4], while sick leave is 12 days [2].';
    const { byIndex } = resolveMessageCitations(content, legacyCitations);
    const { segments, unreferenced } = splitAnswerSegments(content, byIndex);

    expect(unreferenced).toHaveLength(0);
    const cites = segments.filter(s => s.type === 'cite');
    expect(cites.map(c => ({ idx: c.index, page: c.citation.page, doc: c.citation.documentName }))).toEqual([
      { idx: 4, page: 6, doc: 'Travel.pdf' },
      { idx: 2, page: 2, doc: 'Policy.pdf' }
    ]);
  });

  it('maps single legacy [2] citation to index 2 instead of [1]', () => {
    const legacy = [{ documentName: 'Policy.pdf', page: 2, excerpt: 'Annual leave is 24 days.' }];
    const content = 'Employees receive 24 days [2].';
    const { byIndex } = resolveMessageCitations(content, legacy);
    const { segments } = splitAnswerSegments(content, byIndex);
    expect(segments.filter(s => s.type === 'cite').map(s => s.index)).toEqual([2]);
  });

  it('uses persisted citation indices when present', () => {
    const saved = [{ index: 1, documentName: 'Policy.pdf', page: 4, excerpt: 'Exact line.' }];
    const content = 'Answer [1].';
    const { byIndex } = resolveMessageCitations(content, saved);
    const { segments } = splitAnswerSegments(content, byIndex);
    expect(segments.filter(s => s.type === 'cite').map(s => s.index)).toEqual([1]);
  });
});
