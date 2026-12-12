'use client';
import { X } from 'lucide-react';
import type { ResolvedCitation } from '../types/workspace';

export function CitationPopover({
  id,
  citation,
  onClose
}: {
  id: string;
  citation: ResolvedCitation;
  onClose: () => void;
}) {
  return (
    <div id={id} className="cite-popover" role="dialog" aria-label={`Citation ${citation.index} source`}>
      <div className="cite-popover-head">
        <span className="cite-popover-page">Page {citation.page}</span>
        <strong title={citation.documentName}>{citation.documentName}</strong>
        <button type="button" className="icon-button" aria-label="Close citation" title="Close" onClick={onClose}>
          <X size={14} />
        </button>
      </div>
      <blockquote className="cite-popover-excerpt">{citation.excerpt}</blockquote>
    </div>
  );
}
