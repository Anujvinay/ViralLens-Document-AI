import React from 'react';
import { ResolvedCitation, splitAnswerSegments } from './citations';

export type MdBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'paragraph'; text: string };

export function safeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return trimmed;
  return null;
}

function splitTableRow(line: string): string[] {
  const inner = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map(c => c.trim());
}

function isTableDivider(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every(c => /^:?-{3,}:?$/.test(c));
}

export function parseMarkdownBlocks(input: string): MdBlock[] {
  const lines = input.replace(/\r\n/g, '\n').split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = /^```([a-zA-Z0-9_-]*)\s*$/.exec(line.trim());
    if (fence) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', lang: fence[1], code: codeLines.join('\n') });
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length as 1 | 2 | 3, text: heading[2].trim() });
      i++;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i].trim()) &&
      !/^#{1,3}\s+/.test(lines[i].trim()) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
  }
  return blocks;
}

type CiteRenderer = (c: ResolvedCitation, key: string) => React.ReactNode;

function renderTextWithCitations(
  text: string,
  byIndex: Map<number, ResolvedCitation>,
  renderCite: CiteRenderer,
  keyPrefix: string
): React.ReactNode[] {
  const { segments } = splitAnswerSegments(text, byIndex);
  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.type === 'text') {
      const lines = seg.text.split('\n');
      lines.forEach((part, li) => {
        if (li > 0) nodes.push(<br key={`${keyPrefix}-br-${i}-${li}`} />);
        if (part) nodes.push(<React.Fragment key={`${keyPrefix}-t-${i}-${li}`}>{part}</React.Fragment>);
      });
      continue;
    }
    // Bind consecutive citations and immediately following punctuation together to avoid orphan '.' wraps on mobile.
    const cluster: ResolvedCitation[] = [seg.citation];
    while (i + 1 < segments.length && segments[i + 1].type === 'cite') {
      i++;
      cluster.push((segments[i] as { type: 'cite'; citation: ResolvedCitation }).citation);
    }
    let trailing = '';
    if (i + 1 < segments.length && segments[i + 1].type === 'text') {
      const nextText = (segments[i + 1] as { type: 'text'; text: string }).text;
      const punct = /^([.,;:?!])([\s\S]*)$/.exec(nextText);
      if (punct) {
        trailing = punct[1];
        segments[i + 1] = { type: 'text', text: punct[2] };
      }
    }
    nodes.push(
      <span className="cite-cluster" key={`${keyPrefix}-cl-${i}`}>
        {cluster.map((c, ci) => renderCite(c, `${keyPrefix}-c-${i}-${ci}`))}
        {trailing}
      </span>
    );
  }
  return nodes;
}

function renderInline(
  text: string,
  byIndex: Map<number, ResolvedCitation>,
  renderCite: CiteRenderer,
  keyPrefix: string
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRe =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|(?<!\*)\*[^*\n]+\*(?!\*)|(?<![a-zA-Z0-9])_[^_\n]+_(?![a-zA-Z0-9])|\[[^\]\n]+\]\([^)\n]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(
        ...renderTextWithCitations(text.slice(last, match.index), byIndex, renderCite, `${keyPrefix}-p-${k++}`)
      );
    }
    const tok = match[0];
    if (tok.startsWith('`')) {
      nodes.push(
        <code className="md-inline-code" key={`${keyPrefix}-code-${k++}`}>
          {tok.slice(1, -1)}
        </code>
      );
    } else if (tok.startsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${k++}`}>
          {renderTextWithCitations(tok.slice(2, -2), byIndex, renderCite, `${keyPrefix}-bi-${k}`)}
        </strong>
      );
    } else if (tok.startsWith('*') || tok.startsWith('_')) {
      nodes.push(
        <em key={`${keyPrefix}-em-${k++}`}>
          {renderTextWithCitations(tok.slice(1, -1), byIndex, renderCite, `${keyPrefix}-ei-${k}`)}
        </em>
      );
    } else if (tok.startsWith('[')) {
      const lm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
      const href = lm ? safeHref(lm[2]) : null;
      if (lm && href) {
        nodes.push(
          <a key={`${keyPrefix}-a-${k++}`} href={href} target="_blank" rel="noopener noreferrer">
            {lm[1]}
          </a>
        );
      } else {
        nodes.push(<React.Fragment key={`${keyPrefix}-badlink-${k++}`}>{tok}</React.Fragment>);
      }
    }
    last = match.index + tok.length;
  }

  if (last < text.length) {
    nodes.push(...renderTextWithCitations(text.slice(last), byIndex, renderCite, `${keyPrefix}-tail-${k}`));
  }
  return nodes;
}

export function SafeMarkdown({
  content,
  byIndex,
  renderCite
}: {
  content: string;
  byIndex: Map<number, ResolvedCitation>;
  renderCite: CiteRenderer;
}) {
  const blocks = parseMarkdownBlocks(content);
  return (
    <div className="md-body">
      {blocks.map((block, bi) => {
        const kp = `b-${bi}`;
        if (block.type === 'heading') {
          if (block.level === 1) return <h2 key={kp}>{renderInline(block.text, byIndex, renderCite, kp)}</h2>;
          if (block.level === 2) return <h3 key={kp}>{renderInline(block.text, byIndex, renderCite, kp)}</h3>;
          return <h4 key={kp}>{renderInline(block.text, byIndex, renderCite, kp)}</h4>;
        }
        if (block.type === 'code') {
          return (
            <pre className="md-pre" key={kp}>
              <code>{block.code}</code>
            </pre>
          );
        }
        if (block.type === 'blockquote') {
          return (
            <blockquote className="md-quote" key={kp}>
              {block.lines.map((l, li) => (
                <p key={`${kp}-q-${li}`}>{renderInline(l, byIndex, renderCite, `${kp}-q-${li}`)}</p>
              ))}
            </blockquote>
          );
        }
        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul';
          return (
            <Tag key={kp}>
              {block.items.map((item, ii) => (
                <li key={`${kp}-li-${ii}`}>{renderInline(item, byIndex, renderCite, `${kp}-li-${ii}`)}</li>
              ))}
            </Tag>
          );
        }
        if (block.type === 'table') {
          return (
            <div className="md-table-wrap" key={kp}>
              <table>
                <thead>
                  <tr>
                    {block.headers.map((h, hi) => (
                      <th key={`${kp}-th-${hi}`}>{renderInline(h, byIndex, renderCite, `${kp}-th-${hi}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, ri) => (
                    <tr key={`${kp}-tr-${ri}`}>
                      {block.headers.map((_, ci) => (
                        <td key={`${kp}-td-${ri}-${ci}`}>
                          {renderInline(row[ci] || '', byIndex, renderCite, `${kp}-td-${ri}-${ci}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={kp}>{renderInline(block.text, byIndex, renderCite, kp)}</p>;
      })}
    </div>
  );
}
