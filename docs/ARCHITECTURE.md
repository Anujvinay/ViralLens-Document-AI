# Architecture

ViralLens is a two-process TypeScript application: a Next.js App Router client (`web/`) and an Express REST API (`server/`). MongoDB Atlas stores users, document metadata, immutable processing versions, bounded text chunks with `3072`-dimensional embeddings, and user-scoped conversation messages.

## Data ownership and versioning

Every resource query filters by the authenticated `userId`. Uploaded files pass magic-byte signature validation (`%PDF-`), size limits (`MAX_UPLOAD_MB`), and Zod parameter checks before ingestion begins. Each upload or replacement creates a separate immutable version record:

1. Initial processing extracts page-aware text, splits pages into bounded overlapping chunks, embeds chunks with Gemini (`gemini-embedding-001`, `3072` dimensions), and stores them under the pending `versionId`.
2. During replacement, the prior active version remains searchable until the new version finishes indexing. Activation updates `activeVersionId` atomically and removes retired chunks.
3. Deleting a document deletes the document, its versions, and its chunks for that user, making cited pages unavailable on future requests.

## Scoped RAG pipeline and chat flow

1. Standalone conversational turns (`Hi`/`Hello`, `What is your name?`, `What can you do?`) are answered locally in `POST /api/chat` (`localQuickReply()` in `server/src/rag.ts`) before `embed()` or `answer()`, consuming zero Gemini or Groq API quota while leaving factual and greeting-prefixed questions routed to RAG.
2. Each conversation stores a bounded list of selected `documentIds` (also editable on the conversation or updated per turn). `POST /api/chat` validates ownership and `ready` status on every request, resolves current `activeVersionId` values, and filters MongoDB Atlas Vector Search by `userId`, `documentId`, `versionId`, and chunk status.
3. Answer generation receives only retrieved evidence plus bounded prior user/assistant turns for multi-turn coherence (`conversation` history cannot widen document scope).
4. `normalizeCitations()` remaps non-consecutive LLM `[n]` citations in first-appearance order to `[1]`, `[2]`, ... in both answer text and persisted citation metadata (`index`, `chunkId`, `documentId`, `documentName`, `page`, `excerpt`).
5. Before persisting the user/assistant messages in a Mongoose transaction (`ordered: true`), the server revalidates active document versions so concurrent deletions or replacements cannot commit stale evidence.
6. Question editing and answer regeneration send `truncateFrom` (user-scoped index inside the conversation) so `POST /api/chat` atomically truncates downstream turns inside the transaction before writing the replacement turn. Conversations can also be renamed via `PATCH /api/conversations/:id`, and their initial `'New conversation'` title deterministically updates from the first substantive question.

## Provider separation and security boundaries

- **AI provider boundaries:** Embeddings always use server-side `gemini-embedding-001` (`3072` dims) to match the Atlas Vector Search index. Answer generation supports explicit provider selection (`gemini` or `groq`) and consent-based fallback (`allowFallback: true`) only when explicitly confirmed by the user after Gemini returns HTTP `429`.
- **Web and API hardening:** `HttpOnly` `SameSite=Lax` JWT cookies, Helmet security headers, strict CORS allowlisting (`FRONTEND_URL`), IP rate limiting on auth and API endpoints, bcrypt password hashing, Zod validation on all inputs and ObjectIds, sanitized API errors, zero-HTML pure-React Markdown rendering with protocol-filtered links (`http`, `https`, `mailto`), and secret-free logging.
