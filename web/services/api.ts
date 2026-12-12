import type { AiConfig, AiProvider, Citation, Conversation, Doc, Message } from '../types/workspace';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export class AuthExpiredError extends Error {
  constructor() {
    super('Authentication required');
  }
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public fallbackAvailable = false
  ) {
    super(message);
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    ...init
  });
  if (response.status === 401) {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.location.href = '/';
    }
    throw new AuthExpiredError();
  }
  return response;
}

export async function authenticate(mode: 'login' | 'register', email: string, password: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/auth/${mode}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || 'Request failed');
  }
}

export async function logout(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' });
}

export async function loadWorkspaceBootstrap() {
  return Promise.all([request('/api/documents'), request('/api/conversations'), request('/api/ai-config')]);
}

export async function uploadPdf(file: File, replaceDocumentId?: string): Promise<void> {
  const form = new FormData();
  form.append('file', file);
  const response = await request(`/api/documents${replaceDocumentId ? `/${replaceDocumentId}/versions` : ''}`, {
    method: 'POST',
    body: form
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || 'Upload failed');
  }
}

export async function deleteDocumentById(id: string): Promise<boolean> {
  const response = await request(`/api/documents/${id}`, { method: 'DELETE' });
  return response.ok;
}

export async function fetchConversationMessages(id: string): Promise<Message[] | null> {
  const response = await request(`/api/conversations/${id}/messages`);
  if (!response.ok) return null;
  return response.json();
}

export async function renameConversationById(id: string, title: string): Promise<Conversation | null> {
  const response = await request(`/api/conversations/${id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title })
  });
  if (!response.ok) return null;
  return response.json();
}

export async function deleteConversationById(id: string): Promise<boolean> {
  const response = await request(`/api/conversations/${id}`, { method: 'DELETE' });
  return response.ok;
}

export interface ChatResponsePayload {
  answer: string;
  citations?: Citation[];
  conversationId: string;
  title?: string;
}

export async function sendChatMessage(params: {
  question: string;
  conversationId?: string;
  documentIds: string[];
  provider: AiProvider;
  allowFallback: boolean;
  truncateFrom?: number;
}): Promise<ChatResponsePayload> {
  const response = await request('/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      question: params.question,
      conversationId: params.conversationId || undefined,
      documentIds: params.documentIds,
      provider: params.provider,
      allowFallback: params.allowFallback,
      ...(params.truncateFrom !== undefined ? { truncateFrom: params.truncateFrom } : {})
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(data?.error || 'Could not answer', Boolean(data?.fallbackAvailable));
  }
  return data;
}

export type { AiConfig, Doc };
