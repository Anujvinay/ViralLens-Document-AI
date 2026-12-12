# ViralLens

ViralLens is a private, citation-grounded multi-PDF question-answering workspace built with Next.js App Router, Express, MongoDB Atlas Vector Search, Gemini embeddings (`3072` dimensions), and Gemini / Groq answer generation.

## Problem statement

General-purpose AI chats often mix context across unrelated files, hallucinate table numbers, or return answers without verifiable provenance. ViralLens scopes every retrieval query to an authenticated user's explicitly selected, currently active PDF versions and maps inline citation markers (`[1]`, `[2]`) to persisted page numbers and verbatim source excerpts.

## Key functionality

- **Account isolation & session auth:** Sign up, sign in, and sign out with bcrypt password hashing (`cost 12`), `HttpOnly` `SameSite=Lax` JWT cookies, Zod boundary validation, origin CSRF guards, and rate-limited auth routes.
- **Multi-PDF library & lifecycle:** Drag-and-drop or file-picker PDF uploads (`%PDF-` signature + `20 MB` check), active-version tracking during concurrent document replacement, atomic old-chunk purging, and full deletion cascade with stale-citation invalidation.
- **Document-scoped RAG & table preservation:** Geometry-aware PDF text extraction preserving visual rows and table columns (`|`), hybrid vector + lexical identifier/phrase reranking across selected documents, and MongoDB Atlas `$vectorSearch` readiness polling.
- **Multi-turn workspace:** Persistent conversation history with search, inline rename, delete confirmation, question editing, answer regeneration, copy actions, empty-thread suggested questions, and local zero-quota handling for standalone greetings, identity, and capability prompts.
- **Safe Markdown & inline citations:** Pure-React Markdown rendering (headings, lists, tables, blockquotes, code blocks, sanitized `http`/`https`/`mailto` links; raw HTML disabled) paired with compact `[n]` inline buttons opening keyboard-dismissible source popovers.
- **Themes & responsive shell:** Light, Dark, and System theme modes persisted in `localStorage` without hydration flash, collapsible left/right rails, and verified layouts across `1440px`, `768px`, `390px`, and `320px`.

## Application screenshots

Captured from the running workspace using synthetic PDFs and sample policy conversations:

![ViralLens Workspace in Light Mode](docs/screenshots/workspace-light.png)

![ViralLens Workspace in Dark Mode](docs/screenshots/workspace-dark.png)

## Technology stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript 5, `lucide-react`, `react-dropzone`, local IBM Plex Sans & Mono fonts ([notice](web/fonts/NOTICE.md))
- **Backend:** Express 5, TypeScript 5, Mongoose 8, Zod 4, Busboy, `pdf-parse`, `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`
- **Database & Vector Search:** MongoDB Atlas (`8.0+`) + Atlas Vector Search (`chunk_vector_index`, `3072`-dim cosine similarity)
- **AI Providers:** Google Gemini (`gemini-embedding-001` for `3072`-dim embeddings, optional `gemini-flash-latest` chat) and Groq (`qwen/qwen3.8-27b` for explicit chat or consent-based HTTP `429` fallback)
- **Tooling & Testing:** ESLint 9, Prettier, Vitest (`18` unit tests), Playwright, Docker Compose

## Architecture overview

```mermaid
flowchart LR
  U["Browser (Next.js App Router)"] -->|"HttpOnly Cookie + JSON / Multipart"| API["Express API (server/)"]
  API -->|"Auth, Metadata, History, Chunks"| MDB["MongoDB Atlas"]
  API -->|"vectorSearch (userId + versionId + status)"| VDX["Atlas Vector Index (3072d)"]
  API -->|"Document & Query Embeddings"| GEM["Gemini gemini-embedding-001"]
  API -->|"Grounded Answer (Selected Provider)"| GEN["Gemini / Groq (Explicit or 429 Consent)"]
```

## RAG data flow

```mermaid
flowchart TD
  Q["User Question"] --> QR{"Standalone greeting / identity / capability?"}
  QR -->|Yes| LOC["Return local reply (0 AI quota)"]
  QR -->|No| CTX["Build retrieval query (isolates standalone turns; resolves contextual follow-ups)"]
  CTX --> EMB["Embed via Gemini (3072 dims)"]
  EMB --> VS["Atlas $vectorSearch (candidateLimit=48, numCandidates=400, active version filter)"]
  VS --> RR["Hybrid lexical/code reranker + multi-doc fairness balance (top 8)"]
  RR --> LLM["Generate grounded answer (temp=0, untrusted data boundary)"]
  LLM --> NC["Normalize [n] citations + re-verify active versionIds"]
  NC --> TX["Transactional Message save (truncateFrom on edit/regenerate)"]
```

## Database design overview

Six Mongoose collections in [server/src/models/index.ts](server/src/models/index.ts):

- `users`: `{ email (unique, indexed), passwordHash }`
- `documents`: `{ userId (indexed), title, activeVersionId, status ('processing' | 'ready' | 'failed' | 'deleted'), versionCount }`
- `versions`: `{ documentId, userId, version, status ('processing' | 'active' | 'failed' | 'retired'), originalName, sha256, pageCount, error }`
- `chunks`: `{ userId, documentId, versionId, page, text, embedding ([Number]), status ('active' | 'retired') }` (stored outside `documents` so large multi-page PDFs stay well clear of the 16 MB BSON limit)
- `conversations`: `{ userId, title, documentIds (bounded array <= 30) }`
- `messages`: `{ userId, conversationId, role ('user' | 'assistant'), content, citations: [{ index, chunkId, documentId, documentName, page, excerpt }] }`

## Document lifecycle

1. **Upload:** API checks `%PDF-` signature and size, stores `Document` (`processing`) + `Version 1`, and returns `202 Accepted`.
2. **Ingestion:** Extracts page-aware geometry text (`|` column separators + `\n` rows), chunks into overlapping slices, computes `3072`-dim Gemini embeddings, inserts chunks, waits up to `15s` for Atlas `$vectorSearch` indexing (`0` extra API calls), then activates `activeVersionId` in a transaction.
3. **Replacement:** Prior `activeVersionId` stays searchable while the new version indexes. Activation atomically swaps `activeVersionId`, retires older chunks, and invalidates citations pointing to the replaced document.
4. **Deletion:** Marks document `deleted`, deletes chunks, retires versions, pulls ID from conversations, and replaces affected historical assistant citations with an explicit invalidation message.

## Security architecture

- Every database query filters by `req.userId` extracted from the verified `vl_session` JWT cookie.
- ObjectId route parameters (`param('id')`) and request payloads (`server/src/validators/schemas.ts`) validate via Zod before touching MongoDB or AI APIs.
- Mutating routes outside `/api/auth/login` and `/api/auth/register` enforce `Origin` / `Sec-Fetch-Site` checks alongside `cors({ credentials: true })`.
- Helmet sets security headers; `express-rate-limit` throttles general API (`100/min`) and auth (`20/15min`) endpoints.
- Uploaded PDF text and prior turns are framed as untrusted data inside system instructions; rendered Markdown blocks raw HTML execution and unsafe URI schemes (`javascript:`, `data:`).
- Gemini-to-Groq fallback never happens silently; HTTP `429` requires explicit checkbox opt-in or user-triggered `Retry with Groq`.

## Repository folder structure

```text
ViralLens-Assignment/
├── web/                        # Next.js App Router frontend
│   ├── app/                    # Routes (/ and /workspace), layout, globals.css
│   ├── components/             # Cohesive workspace & auth UI components
│   ├── hooks/                  # Theme state hook (Light / Dark / System)
│   ├── lib/                    # Citation mapper, safe Markdown parser, unit tests
│   ├── services/               # Typed fetch wrapper with 401 session handling
│   ├── types/                  # Shared frontend domain types
│   └── fonts/                  # Local IBM Plex Sans & Mono WOFF2 + NOTICE.md
├── server/src/                 # Express TypeScript REST API
│   ├── config/                 # Zod env validation & Mongoose connection
│   ├── middleware/             # Auth JWT cookies, CORS/CSRF/rate limits, Busboy upload
│   ├── models/                 # Mongoose schemas & indexes
│   ├── routes/                 # auth, documents, and chat/conversations routes
│   ├── services/               # PDF extraction, ingestion pipeline, hybrid RAG
│   ├── validators/             # Zod API boundary schemas
│   ├── types/                  # Backend domain interfaces
│   ├── app.ts                  # Express app composition
│   ├── index.ts                # Process entrypoint
│   └── rag.test.ts             # Unit tests for RAG, citations, quick replies, tables
├── tests/
│   ├── integration/            # API validation, transaction, version-scope, RAG & security suites
│   └── e2e/                    # Playwright auth, retry/replace/delete, scroll, workspace E2E
├── docs/                       # Supporting architecture, design, audit & AI usage records
│   └── screenshots/            # Verified synthetic UI screenshots
├── ATLAS_VECTOR_INDEX.json     # Atlas Vector Search index definition (3072 dims)
├── Dockerfile                  # Multi-stage Node 22 build (inlines NEXT_PUBLIC_API_URL)
├── docker-compose.yml          # Two-container startup (api :5000, web :3000)
├── eslint.config.mjs           # ESLint flat config
├── .prettierrc                 # Prettier formatting rules
├── .env.example                # Safe environment variable template
└── README.md
```

## Configuration & startup

### 1. Required environment variables

Copy `.env.example` to `.env` (`.env` is gitignored; never commit real keys):

| Variable                               | Purpose                                                                    |
| :------------------------------------- | :------------------------------------------------------------------------- |
| `MONGODB_URI`                          | MongoDB Atlas connection string (`8.0+`)                                   |
| `JWT_SECRET`                           | Random secret (`>= 32` characters) for `vl_session` cookies                |
| `GEMINI_API_KEY`                       | Required for `gemini-embedding-001` (`3072` dims) and optional Gemini chat |
| `AI_PROVIDER`                          | Primary chat provider (`gemini` or `groq`)                                 |
| `AI_FALLBACK_PROVIDER`                 | `groq` (consent-based `429` fallback) or `none`                            |
| `GROQ_API_KEY`                         | Optional Groq API key (`qwen/qwen3.8-27b`)                                 |
| `FRONTEND_URL` / `NEXT_PUBLIC_API_URL` | `http://localhost:3000` and `http://localhost:5000`                        |
| `COOKIE_SECURE`                        | `false` for local HTTP `localhost`; `true` behind HTTPS                    |

### 2. MongoDB Atlas & Vector Search setup

Create a `vectorSearch` index named `chunk_vector_index` on the `chunks` collection matching [`ATLAS_VECTOR_INDEX.json`](ATLAS_VECTOR_INDEX.json) (`3072` dimensions, `cosine`, filter paths `userId`, `versionId`, `status`).

### 3. Gemini & Groq provider setup

Obtain a Google AI Studio key for `GEMINI_API_KEY` (`gemini-embedding-001`). Optionally configure `GROQ_API_KEY` and `AI_FALLBACK_PROVIDER=groq` to allow explicit Groq chat selection or one-click consent fallback if Gemini returns `HTTP 429`.

### 4. One-command Docker startup

After configuring `.env` and `chunk_vector_index` on Atlas:

```bash
docker compose up --build
```

- Web UI: `http://localhost:3000`
- API health check: `http://localhost:5000/health` (`{"ok":true}`)

Local development without Docker: `npm install` then `npm run dev`.

## API overview

| Method & Path                                                                          | Purpose                                                                                    |
| :------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| `GET /health`                                                                          | Service liveness probe                                                                     |
| `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`             | Session lifecycle via HttpOnly JWT cookie                                                  |
| `GET /api/documents`, `GET /api/documents/:id`                                         | List or inspect user-owned non-deleted PDFs                                                |
| `POST /api/documents`, `POST /api/documents/:id/versions`, `DELETE /api/documents/:id` | Upload PDF, replace version, or delete document & chunks                                   |
| `GET /api/ai-config`                                                                   | Expose active provider & consent fallback availability                                     |
| `POST /api/chat`                                                                       | Scoped RAG or local quick reply with atomic history transaction (`truncateFrom` supported) |
| `GET/PATCH/DELETE /api/conversations/:id`, `GET /api/conversations/:id/messages`       | List, rename, delete, and load user-scoped turns                                           |

## Testing & verification results

Static quality and unit checks:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test -- --run --pool=threads --poolOptions.threads.singleThread=true
npm run build
```

Integration & browser suites against running Docker containers (`http://localhost:5000`, `http://localhost:3000`):

```bash
node tests/integration/api-validation.mjs
node --env-file=.env tests/integration/version-scope.mjs
node --env-file=.env tests/integration/transaction.mjs
CHAT_PROVIDER=groq node tests/integration/rag-pipeline.mjs
CHAT_PROVIDER=groq node tests/integration/security.mjs
node --env-file=.env tests/e2e/auth-smoke.mjs
node --env-file=.env tests/e2e/chat-retry.mjs
node --env-file=.env tests/e2e/scroll-responsive.mjs
```

### Actual verified results

- **Prettier, ESLint, TypeScript, Vitest & Production Build:** `format:check` clean across all files; `lint` (`--max-warnings=0`) passed across `web`, `server/src`, and `tests`; `typecheck` passed; `18/18` unit tests passed; `next build web` + `tsc` succeeded.
- **Docker integration & E2E (Groq chat + Gemini embeddings on rebuilt containers):** Passed all gates in `api-validation.mjs`, `version-scope.mjs`, `transaction.mjs`, `rag-pipeline.mjs` (two-PDF scoping, follow-up, replacement invalidation, deletion isolation), `security.mjs` (prompt injection rejection + insufficient evidence), `auth-smoke.mjs`, `chat-retry.mjs` (inline retry without duplicate turns, replacement scope, delete confirm/cancel), `scroll-responsive.mjs` (`24`-turn scroll stability + `390px`/`320px` mobile header checks), and the 36-page table + multi-doc consistency test (`handbook-36p.pdf` + `regional-addendum.pdf`).
- **Not re-executed standalone:** `tests/e2e/workspace.mjs` targets default Gemini chat without Groq fallback and hits upstream Gemini `HTTP 429`; all covered workflows were verified via `rag-pipeline.mjs`, `auth-smoke.mjs`, `chat-retry.mjs`, and `scroll-responsive.mjs`.

## Technical decisions & trade-offs

- **Custom pure-React Markdown parser vs. rich HTML sanitizer bundles:** Keeps bundle size small and eliminates raw HTML/script execution vectors; trades off footnotes and raw HTML embeds.
- **Uniform `3072`-dim Gemini embeddings + hybrid reranking vs. dual vector indexes:** Keeps one Atlas `vectorSearch` index across both Gemini and Groq chat providers while adding deterministic exact-code (`G5`), bigram, and multi-doc balancing in application code.
- **Geometry-based `pdf.js` table extraction:** Clusters `(x, y)` coordinates and column gaps into `|`-delimited rows without flattening text runs, improving table QA accuracy while assuming selectable text PDFs (no OCR).

## Known limitations & deferred features

- **Limitations:** Free-tier Gemini generation (`gemini-flash-latest`) hits `HTTP 429` under load (Groq covers live verification while Gemini handles embeddings); Express rate limiters are in-memory per container instance; complex multi-column PDF layouts without extractable text or heavy kerning gaps can still show minor spacing quirks; processed text is governed by external AI provider retention policies.
- **Deferred features:** Token-by-token response streaming, interactive in-browser PDF page/highlight viewer, OCR for scanned image-only PDFs, and the standalone demo walkthrough video.

## Supporting documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): system boundaries, versioning, and RAG flow
- [docs/DESIGN.md](docs/DESIGN.md): UI tokens, Light/Dark specs, and accessibility decisions
- [docs/FINAL_AUDIT.md](docs/FINAL_AUDIT.md): end-to-end audit findings, 36-page RAG investigation, and test logs
- [docs/AI_USAGE.md](docs/AI_USAGE.md): AI development record and independently detected/resolved bugs (`NEXT_PUBLIC_API_URL` build-arg mismatch, Mongoose transaction ordering, `320px` placeholder clip)
- [docs/TASKS.md](docs/TASKS.md) & [docs/AUDIT_REPORT.md](docs/AUDIT_REPORT.md): chronological implementation and audit logs
