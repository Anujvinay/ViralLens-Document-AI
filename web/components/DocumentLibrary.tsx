'use client';
import type { RefObject } from 'react';
import type { DropzoneInputProps, DropzoneRootProps } from 'react-dropzone';
import { Upload, X } from 'lucide-react';
import { isDocSelectable, type AiConfig, type AiProvider, type Doc } from '../types/workspace';

export function DocumentLibrary({
  drawerOpen,
  docs,
  readyCount,
  selectedIds,
  notice,
  error,
  confirmDeleteId,
  provider,
  aiConfig,
  fileInputRef,
  replaceInputRef,
  replaceId,
  dropRootProps,
  dropInputProps,
  onCloseDrawer,
  onDismissAlert,
  onTriggerUpload,
  onSelectAll,
  onDeselectAll,
  onToggleSelect,
  onStartReplace,
  onReplaceFile,
  onDeleteDoc,
  onCancelDeleteDoc
}: {
  drawerOpen: boolean;
  docs: Doc[];
  readyCount: number;
  selectedIds: string[];
  notice: string;
  error: string;
  confirmDeleteId: string;
  provider: AiProvider;
  aiConfig: AiConfig;
  fileInputRef: RefObject<HTMLInputElement | null>;
  replaceInputRef: RefObject<HTMLInputElement | null>;
  replaceId: string;
  dropRootProps: DropzoneRootProps;
  dropInputProps: DropzoneInputProps;
  onCloseDrawer: () => void;
  onDismissAlert: () => void;
  onTriggerUpload: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onToggleSelect: (id: string, checked: boolean) => void;
  onStartReplace: (id: string) => void;
  onReplaceFile: (file: File | undefined, id: string) => void;
  onDeleteDoc: (id: string) => void;
  onCancelDeleteDoc: () => void;
}) {
  return (
    <aside className={drawerOpen ? 'source-rail drawer-open' : 'source-rail'} aria-label="Document library">
      <header>
        <strong>Library</strong>
        <span className="mono">
          {docs.length} file{docs.length === 1 ? '' : 's'}
        </span>
        <button type="button" className="primary-button compact" onClick={onTriggerUpload}>
          <Upload size={14} />
          Upload PDF
        </button>
        <button
          type="button"
          className="icon-button tablet-close"
          aria-label="Close library"
          title="Close library"
          onClick={onCloseDrawer}
        >
          <X size={16} />
        </button>
      </header>
      {notice || error ? (
        <div className={error ? 'notice error-notice' : 'notice'} role="status">
          <span>{error || notice}</span>
          <button type="button" className="icon-button" aria-label="Dismiss notice" onClick={onDismissAlert}>
            <X size={14} />
          </button>
        </div>
      ) : null}
      <div className="compact-drop" {...dropRootProps}>
        <input {...dropInputProps} ref={fileInputRef} />
        <span>Drop PDF here or click to upload (max 20 MB)</span>
      </div>
      <div className="scope-actions">
        <button type="button" disabled={readyCount === 0} onClick={onSelectAll}>
          Select all
        </button>
        <button type="button" disabled={selectedIds.length === 0} onClick={onDeselectAll}>
          Deselect all
        </button>
      </div>
      <div className="document-list">
        {docs.length === 0 ? (
          <p className="empty-history">No PDFs uploaded yet.</p>
        ) : (
          docs.map(d => (
            <div className="document-row" key={d._id}>
              <div className="document-name">
                <input
                  type="checkbox"
                  aria-label={`Select ${d.title}`}
                  checked={selectedIds.includes(d._id)}
                  disabled={!isDocSelectable(d)}
                  onChange={e => onToggleSelect(d._id, e.target.checked)}
                />
                <span className="pdf-chip">PDF</span>
                <strong title={d.title}>{d.title}</strong>
              </div>
              <div className="document-meta">
                <span className={`status ${d.status}`}>
                  <i />
                  {d.status[0].toUpperCase() + d.status.slice(1)}
                </span>
                <span className="doc-actions">
                  <input
                    ref={el => {
                      if (el && replaceId === d._id) replaceInputRef.current = el;
                    }}
                    hidden
                    type="file"
                    accept="application/pdf"
                    onChange={e => onReplaceFile(e.target.files?.[0], d._id)}
                  />
                  <button type="button" className="ghost-button" onClick={() => onStartReplace(d._id)}>
                    Replace
                  </button>
                  <button type="button" className="ghost-button delete-button" onClick={() => onDeleteDoc(d._id)}>
                    {confirmDeleteId === d._id ? 'Confirm delete' : 'Delete'}
                  </button>
                  {confirmDeleteId === d._id ? (
                    <button type="button" className="ghost-button" onClick={onCancelDeleteDoc}>
                      Cancel
                    </button>
                  ) : null}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
      <footer>
        {provider === 'groq'
          ? 'PDFs are indexed via Gemini. Answers use Groq over ready documents only.'
          : aiConfig.fallbackAvailable
            ? 'PDFs are indexed via Gemini. Answers use Gemini, or Groq only with explicit consent.'
            : 'PDFs are processed by Gemini. Answers cite ready documents only.'}
      </footer>
    </aside>
  );
}
