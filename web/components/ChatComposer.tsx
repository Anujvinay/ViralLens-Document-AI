'use client';
import type { FormEvent, RefObject } from 'react';
import { ArrowUp, Paperclip } from 'lucide-react';
import type { AiConfig, AiProvider, Doc } from '../types/workspace';

export function ChatComposer({
  hiddenMobile,
  textareaRef,
  question,
  busy,
  readyCount,
  selectedReady,
  provider,
  allowFallback,
  aiConfig,
  onChangeQuestion,
  onTriggerAttach,
  onChangeProvider,
  onChangeFallback,
  onSubmit
}: {
  hiddenMobile: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  question: string;
  busy: boolean;
  readyCount: number;
  selectedReady: Doc[];
  provider: AiProvider;
  allowFallback: boolean;
  aiConfig: AiConfig;
  onChangeQuestion: (value: string) => void;
  onTriggerAttach: () => void;
  onChangeProvider: (provider: AiProvider) => void;
  onChangeFallback: (checked: boolean) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <form className={hiddenMobile ? 'composer hidden-mobile' : 'composer'} onSubmit={onSubmit}>
      <div className="composer-box">
        <div className="selected-scope">
          {selectedReady.length
            ? `${selectedReady.length} selected: ${selectedReady.map(d => d.title).join(' · ')}`
            : 'Select ready documents in Library'}
        </div>
        <textarea
          ref={textareaRef}
          id="chat-question"
          name="question"
          aria-label="Question"
          rows={1}
          value={question}
          disabled={busy || selectedReady.length === 0}
          onChange={e => onChangeQuestion(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={
            readyCount ? 'Ask a question about your selected documents' : 'Upload and index a PDF to ask a question'
          }
        />
        <div className="composer-bottom">
          <div className="composer-left-tools">
            <button
              type="button"
              className="icon-button"
              title="Attach PDF"
              aria-label="Attach PDF"
              disabled={busy}
              onClick={onTriggerAttach}
            >
              <Paperclip size={15} />
            </button>
            <span className="composer-hint">Enter to send · Shift+Enter for new line</span>
            {aiConfig.fallbackAvailable || aiConfig.provider === 'groq' ? (
              <span className="provider-controls">
                {aiConfig.fallbackAvailable ? (
                  <select
                    aria-label="Answer provider"
                    value={provider}
                    onChange={e => onChangeProvider(e.target.value as AiProvider)}
                  >
                    <option value="gemini">Gemini</option>
                    <option value="groq">Groq</option>
                  </select>
                ) : null}
                {provider === 'gemini' && aiConfig.fallbackAvailable ? (
                  <label title="Allow sending excerpts to Groq only if Gemini returns HTTP 429">
                    <input type="checkbox" checked={allowFallback} onChange={e => onChangeFallback(e.target.checked)} />
                    Fallback 429 to Groq
                  </label>
                ) : null}
              </span>
            ) : null}
          </div>
          <button
            type="submit"
            className="primary-button send-button"
            aria-label="Send message"
            title="Send message"
            disabled={busy || selectedReady.length === 0 || !question.trim()}
          >
            <ArrowUp size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}
