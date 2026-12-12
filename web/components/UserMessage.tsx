'use client';
import { Check, Copy, Pencil } from 'lucide-react';

export function UserMessage({
  content,
  isEditing,
  editDraft,
  copied,
  canEdit,
  busy,
  onCopy,
  onStartEdit,
  onChangeDraft,
  onCancelEdit,
  onSaveEdit
}: {
  content: string;
  isEditing: boolean;
  editDraft: string;
  copied: boolean;
  canEdit: boolean;
  busy: boolean;
  onCopy: () => void;
  onStartEdit: () => void;
  onChangeDraft: (value: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
}) {
  return (
    <article className="message user-message">
      {isEditing ? (
        <form
          className="edit-question-form"
          onSubmit={e => {
            e.preventDefault();
            onSaveEdit();
          }}
        >
          <textarea
            aria-label="Edit question"
            rows={2}
            value={editDraft}
            onChange={e => onChangeDraft(e.target.value)}
          />
          <div className="edit-actions">
            <button type="button" className="ghost-button" onClick={onCancelEdit}>
              Cancel
            </button>
            <button type="submit" className="primary-button compact" disabled={busy || !editDraft.trim() || !canEdit}>
              Save and send
            </button>
          </div>
        </form>
      ) : (
        <>
          <p>{content}</p>
          <div className="message-actions user-actions">
            <button
              type="button"
              className="msg-action"
              title="Copy question"
              aria-label="Copy question"
              onClick={onCopy}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
            </button>
            {canEdit ? (
              <button
                type="button"
                className="msg-action"
                title="Edit question"
                aria-label="Edit question"
                disabled={busy}
                onClick={onStartEdit}
              >
                <Pencil size={13} />
              </button>
            ) : null}
          </div>
        </>
      )}
    </article>
  );
}
