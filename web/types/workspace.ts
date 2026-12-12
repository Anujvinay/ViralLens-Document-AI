export type AiProvider = 'gemini' | 'groq';
export type ThemeMode = 'system' | 'light' | 'dark';

export interface Citation {
  index?: number;
  documentId?: string;
  documentName: string;
  page: number;
  excerpt: string;
}

export interface ResolvedCitation extends Citation {
  index: number;
}

export type AnswerSegment =
  | { type: 'text'; text: string }
  | { type: 'cite'; index: number; citation: ResolvedCitation };

export interface Doc {
  _id: string;
  title: string;
  status: string;
  activeVersionId?: string;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
}

export interface Conversation {
  _id: string;
  title: string;
  documentIds?: string[];
}

export interface AiConfig {
  provider: AiProvider;
  fallbackAvailable: boolean;
}

export function isDocSelectable(doc: Doc): boolean {
  return doc.status === 'ready' || (doc.status === 'processing' && Boolean(doc.activeVersionId));
}
