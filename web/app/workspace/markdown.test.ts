import { describe, expect, it } from 'vitest';
import { parseMarkdownBlocks, safeHref } from './markdown.js';

describe('safe markdown parser', () => {
  it('parses headings, lists, blockquotes, tables, and fenced code blocks', () => {
    const md = [
      '## Summary',
      '',
      'Employees receive **24 days** [1][2].',
      '',
      '- Annual leave: 24 days [1]',
      '- Sick leave: 12 days [2]',
      '',
      '> Quoted policy line',
      '',
      '| Type | Days |',
      '| --- | --- |',
      '| Annual | 24 |',
      '',
      '```ts',
      'const x = 1;',
      '```'
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map(b => b.type)).toEqual(['heading', 'paragraph', 'list', 'blockquote', 'table', 'code']);
    const table = blocks.find(b => b.type === 'table');
    expect(table && table.type === 'table' ? table.headers : []).toEqual(['Type', 'Days']);
    expect(table && table.type === 'table' ? table.rows : []).toEqual([['Annual', '24']]);
  });

  it('rejects javascript: and data: links while allowing https and mailto', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHref('https://example.com/docs')).toBe('https://example.com/docs');
    expect(safeHref('mailto:support@example.com')).toBe('mailto:support@example.com');
  });
});
