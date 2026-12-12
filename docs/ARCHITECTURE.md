# Architecture

ViralLens is a two-process TypeScript application: a Next.js App Router client (`web/`) and an Express REST API (`server/`). MongoDB Atlas stores users, document metadata, immutable processing versions, bounded text chunks with `3072`-dimensional embeddings, and user-scoped conversation messages.

## Backend layering (`server/src/`)

- `config/`: Zod-validated environment (`env.ts`) and MongoDB Atlas connection (`db.ts`).
- `models/`: Mongoose schemas (`User`, `Document`, `Version`, `Chunk`, `Conversation`, `Message`) with `userId` indexes and hot-reload guards.
- `middleware/`: `requireAuth` & HttpOnly JWT cookies (`auth.ts`), CORS/CSRF origin checks, rate limiters, ObjectId validation, and safe error handling (`security.ts`), plus Busboy multipart PDF streaming (`upload.ts`).
- `validators/`: Zod API boundary schemas (`schemas.ts`).
- `routes/`: Focused Express routers (`auth.routes.ts`, `documents.routes.ts`, `chat.routes.ts`) mounted by `app.ts`.
- `services/`: Geometry-aware PDF extraction/chunking (`pdf.service.ts`), atomic active-version ingestion (`ingest.service.ts`), and scoped RAG retrieval/reranking/provider execution (`rag.service.ts`).

## Frontend layering (`web/`)

- `app/`: Next.js App Router entrypoints (`layout.tsx` with pre-hydration theme script, auth `page.tsx`, `workspace/page.tsx`, `globals.css`).
- `components/`: `BrandMark`, `ThemeControls`, `ConversationSidebar`, `DocumentLibrary`, `EmptyThread`, `UserMessage`, `AssistantMessage`, `CitationPopover`, and `ChatComposer`.
- `hooks/` & `services/` & `types/` & `lib/`: `useThemeMode` hook, `api.ts` fetch wrapper handling `401` session expiration, shared domain types, citation resolver (`citations.ts`), and safe zero-HTML Markdown renderer (`markdown.tsx`).

## Data ownership, versioning, and RAG flow

Every resource query filters by `req.userId`. During replacement, the prior `activeVersionId` stays searchable while the new version embeds and finishes syncing in Atlas Vector Search (`waitForVectorIndex` capped at `15s`); activation swaps versions atomically in a Mongoose transaction, purges retired chunks, and invalidates stale citations.

Standalone conversational prompts (`Hi`, `What is your name?`, `What can you do?`) resolve locally in `localQuickReply()`. Substantive questions isolate standalone queries from unrelated earlier turns via `buildRetrievalQuery()`, run `$vectorSearch` (`candidateLimit >= 48`, `numCandidates >= 400`), apply deterministic lexical/code/multi-doc reranking (`rerankEvidence`), re-verify active version IDs, and persist user/assistant turns atomically (`truncateFrom` supported for edit and regenerate).
