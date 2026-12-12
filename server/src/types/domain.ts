import type { Types } from 'mongoose';

export type AiProvider = 'gemini' | 'groq';

export interface PageText {
  page: number;
  text: string;
}

export interface PdfTextItem {
  str?: string;
  transform?: number[];
  width?: number;
  hasEOL?: boolean;
}

export interface PdfPageData {
  getTextContent: (options?: { normalizeWhitespace?: boolean }) => Promise<{ items: PdfTextItem[] }>;
}

export interface Evidence {
  index?: number;
  chunkId: string;
  documentId: string;
  documentName: string;
  page: number;
  excerpt: string;
  score?: number;
}

export interface ChatHistoryTurn {
  role: string;
  content: string;
}

export interface VectorChunkRow {
  _id: Types.ObjectId;
  text: string;
  page: number;
  documentId: Types.ObjectId;
  versionId: Types.ObjectId;
  score: number;
}

export interface UploadedPdf {
  buffer: Buffer;
  name: string;
  title?: string;
}
