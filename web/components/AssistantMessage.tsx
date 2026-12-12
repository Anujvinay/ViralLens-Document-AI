'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { resolveMessageCitations } from '../lib/citations';
import { SafeMarkdown } from '../lib/markdown';
import type { Message, ResolvedCitation } from '../types/workspace';
import { CitationPopover } from './CitationPopover';

export function AssistantMessage({
  message,
  idPrefix,
  canRegenerate,
  busy,
  onRegenerate
}: {
  message: Message;
  idPrefix: string;
  canRegenerate: boolean;
  busy: boolean;
  onRegenerate: () => void;
}) {
  const [open, setOpen] = useState<ResolvedCitation | null>(null);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLElement>(null);
  const { byIndex, list } = useMemo(
    () => resolveMessageCitations(message.content, message.citations),
    [message.content, message.citations]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const popId = `${idPrefix}-cite-popover`;
  const toggle = (c: ResolvedCitation) => setOpen(cur => (cur?.index === c.index ? null : c));

  const unreferencedCitations = useMemo(() => {
    const referenced = new Set<number>();
    const re = /\[(\d+)\]/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(message.content)) !== null) referenced.add(Number(match[1]));
    return list.filter(c => !referenced.has(c.index));
  }, [message.content, list]);

  async function copyAnswer() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  const renderCite = (c: ResolvedCitation, key: string) => (
    <button
      key={key}
      type="button"
      className={open?.index === c.index ? 'inline-cite active' : 'inline-cite'}
      aria-expanded={open?.index === c.index}
      aria-controls={open?.index === c.index ? popId : undefined}
      aria-label={`Citation ${c.index}: ${c.documentName}, page ${c.page}`}
      title={`${c.documentName} · p. ${c.page}`}
      onClick={() => toggle(c)}
    >
      {c.index}
    </button>
  );

  return (
    <article ref={wrapRef} className="message assistant-message">
      <SafeMarkdown content={message.content} byIndex={byIndex} renderCite={renderCite} />
      {unreferencedCitations.length > 0 ? (
        <div className="inline-cite-fallback">{unreferencedCitations.map(c => renderCite(c, `fb-${c.index}`))}</div>
      ) : null}
      {open ? <CitationPopover id={popId} citation={open} onClose={() => setOpen(null)} /> : null}
      <div className="message-actions">
        <button type="button" className="msg-action" onClick={copyAnswer} title="Copy answer" aria-label="Copy answer">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
        {canRegenerate ? (
          <button
            type="button"
            className="msg-action"
            disabled={busy}
            onClick={onRegenerate}
            title="Regenerate answer"
            aria-label="Regenerate answer"
          >
            <RotateCcw size={14} />
            <span>Regenerate</span>
          </button>
        ) : null}
      </div>
    </article>
  );
}
