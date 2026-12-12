'use client';
import type { DropzoneRootProps, DropzoneInputProps } from 'react-dropzone';
import { FileText, Upload } from 'lucide-react';
import type { AiConfig, AiProvider } from '../types/workspace';

export function EmptyThread({
  docCount,
  readyCount,
  suggestedPrompts,
  provider,
  aiConfig,
  dropRootProps,
  dropInputProps,
  onTriggerUpload,
  onSelectSuggestion
}: {
  docCount: number;
  readyCount: number;
  suggestedPrompts: string[];
  provider: AiProvider;
  aiConfig: AiConfig;
  dropRootProps: DropzoneRootProps;
  dropInputProps: DropzoneInputProps;
  onTriggerUpload: () => void;
  onSelectSuggestion: (prompt: string) => void;
}) {
  return (
    <div className="empty-thread">
      <FileText size={20} />
      <h1>{docCount ? 'Ask across your documents' : 'Upload a PDF to begin'}</h1>
      <p>
        {docCount
          ? `Questions search your selected ready documents (${readyCount} ready) and cite exact supporting pages.`
          : 'Your documents stay scoped to your account, and answers cite exact source pages.'}
      </p>
      {docCount && readyCount === 0 ? (
        <div className="status-note">Indexing your uploaded PDF. Asking unlocks when status turns Ready.</div>
      ) : docCount === 0 ? (
        <div {...dropRootProps}>
          <input {...dropInputProps} />
          <FileText size={18} />
          <span>Drop a PDF here, or choose a file</span>
          <small>PDF up to 20 MB</small>
          <button
            type="button"
            className="primary-button"
            onClick={e => {
              e.stopPropagation();
              onTriggerUpload();
            }}
          >
            <Upload size={14} />
            Upload PDF
          </button>
        </div>
      ) : (
        <div className="suggestions" aria-label="Suggested questions">
          {suggestedPrompts.map(prompt => (
            <button key={prompt} type="button" className="suggestion-chip" onClick={() => onSelectSuggestion(prompt)}>
              {prompt}
            </button>
          ))}
        </div>
      )}
      <p className="privacy">
        {provider === 'groq'
          ? 'PDFs are indexed via Gemini. Questions and retrieved excerpts are answered via Groq.'
          : aiConfig.fallbackAvailable
            ? 'PDFs are indexed via Gemini. Questions and excerpts are sent to Gemini, or to Groq only when selected or consented on quota limit.'
            : 'Uploaded text is sent to Gemini for indexing and answers.'}
      </p>
    </div>
  );
}
