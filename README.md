# ViralLens

ViralLens is a private PDF evidence workspace: upload multiple PDFs, select which documents belong to a conversation, ask multi-turn follow-up questions, and verify claims with compact inline citations (`[1]`, `[2]`) linked to page numbers and verbatim source excerpts.

## Setup and running

### Prerequisites

- Node.js 22+ and npm (with committed `package-lock.json` for deterministic builds)
- A MongoDB Atlas cluster with Vector Search enabled
- A Gemini API key (`GEMINI_API_KEY`) for `3072`-dimensional embeddings (`gemini-embedding-001`) and optional Gemini chat generation
- Optional: a Groq API key (`GROQ_API_KEY`) for explicit chat generation or consent-based HTTP `429` fallback (`qwen/qwen3.8-27b`)

### 1. Configure environment variables

Copy `.env.example` to `.env` and fill in your credentials (never commit `.env`):

- `MONGODB_URI`: MongoDB Atlas connection string
- `JWT_SECRET`: long random signing secret for session cookies
- `GEMINI_API_KEY`: required for PDF embeddings and query vectorization
- `AI_PROVIDER`: default chat provider (`gemini` or `groq`)
- `AI_FALLBACK_PROVIDER`: set to `groq` to offer one-click consent fallback when Gemini returns `429`, or `none` to disable
- `GROQ_API_KEY` and `GROQ_GENERATION_MODEL`: optional alternative generation provider (defaults to `qwen/qwen3.8-27b`)
- `NEXT_PUBLIC_API_URL`: API origin inlined at Next.js build time (`http://localhost:5000`)
- `COOKIE_SECURE`: set `false` for local HTTP `localhost`, `true` when deploying behind HTTPS

### 2. Create the MongoDB Atlas Vector Search index

On the `chunks` collection in your Atlas database, create a Vector Search index matching [`ATLAS_VECTOR_INDEX.json`](ATLAS_VECTOR_INDEX.json) (`3072` dimensions, `cosine` similarity, filter fields `userId`, `documentId`, `versionId`, `status`).

### 3. Start with one command (Docker Compose)

After configuring `.env` and the Atlas Vector Search index:

```bash
docker compose up --build
```

- Web workspace: `http://localhost:3000`
- Express API & health check: `http://localhost:5000/health`

Docker builds embed local IBM Plex Sans & Mono WOFF2 fonts (`web/fonts/`, licensed under SIL OFL 1.1 per [`web/fonts/NOTICE.md`](web/fonts/NOTICE.md)) and inline `NEXT_PUBLIC_API_URL=http://localhost:5000` cleanly without external font network fetches.

### Local development (non-Docker)

```bash
npm install
npm run dev
```

## Architecture & RAG workflow

- **Frontend (`web/`):** Next.js App Router + React 19 + CSS design tokens (`Light`, `Dark`, and `System` modes persisted in `localStorage` with pre-hydration script to prevent flicker). Collapsible left conversation history sidebar (search, inline rename, delete confirmation), centered chat thread with safe zero-HTML Markdown rendering & interactive `[n]` citation popovers, and collapsible right document library (`react-dropzone` multi-PDF upload, document selection scoping, replacement, delete confirmation).
- **Backend (`server/`):** Express REST API + Mongoose + Zod validation + server-only AI provider calls (`server/src/rag.ts`, `server/src/ingest.ts`).
- **RAG workflow:**
  1. **Ingestion:** Magic-byte `%PDF-` + size verification -> page-aware `pdf-parse` extraction -> overlapping bounded text chunks -> Gemini `3072`-dim embeddings -> pending version persistence -> atomic active-version switch and retired-chunk cleanup.
  2. **Retrieval & generation:** Standalone greetings, identity (`What is your name?`), and capability (`What can you do?`) prompts resolve locally with zero LLM quota. Substantive questions validate user ownership and selected document readiness -> embed query -> Atlas Vector Search filtered by `{ userId, documentId, versionId, status }` -> grounded answer prompt treating PDF text as untrusted data -> `normalizeCitations()` renumbering -> active-version recheck -> transactional Mongoose save (`ordered: true`) supporting edit/regenerate `truncateFrom` and deterministic title derivation.

## Technical decisions & trade-offs

- **Custom safe Markdown renderer (`web/app/workspace/markdown.tsx`):** Avoids shipping a heavy parser + DOM sanitizer chain; blocks raw HTML/scripts by rendering text nodes via React and restricting links to `http:`, `https:`, and `mailto:`, while clustering adjacent inline `[1][2]` citation triggers cleanly. Trade-off: supports common GFM subset (headings, bold/italic, lists, tables, blockquotes, inline/fenced code, safe links) rather than arbitrary HTML embeds or footnote syntax.
- **Gemini-only embeddings + opt-in Groq generation:** Keeping all embeddings on `gemini-embedding-001` preserves a single `3072`-dim Atlas Vector Search index without dual-indexing or re-embedding documents when switching chat providers (`gemini` <-> `groq`). Trade-off: uploading new PDFs or generating query embeddings still depends on Gemini embedding quota.
- **Non-blocking active-version replacement:** Old active versions stay queryable until replacement embeddings finish, then swap atomically. Old citations remain invalidated on version change or deletion. Trade-off: Atlas Vector Search updates asynchronously (`~5–15s` indexing lag after document status flips to `ready`).
- **Deterministic local chat titles & quick replies:** Eliminates extra LLM calls on greetings, identity questions, capability prompts, and initial `'New conversation'` naming. Trade-off: long phrasings outside `localQuickReply()` patterns still use the RAG pipeline.

## Security boundaries

- `HttpOnly` `SameSite=Lax` JWT cookies with server-side secret validation, Helmet headers, strict CORS allowlisting, and IP rate limits on auth and API endpoints.
- Every document, version, chunk, and conversation query filters by authenticated `userId` and validates ObjectIds and payloads with Zod.
- Selected `documentIds` are validated server-side per conversation turn; conversation history cannot leak unselected, replaced, or deleted documents.
- Uploaded PDF text is framed as untrusted data (`System` / evidence-only constraints) against prompt injection; rendered answers cannot execute raw HTML or `javascript:` links.
- Explicit provider disclosure in the workspace and strict consent requirement before falling back from Gemini to Groq on `429`.
- Secret hygiene: API keys and `MONGODB_URI` stay server-side in `.env` (gitignored); only placeholder keys exist in `.env.example`.

## AI provider limitations, deferred features & remaining risks

- **Provider quota limits:** Free-tier Gemini generation (`gemini-flash-latest`) frequently enforces strict `HTTP 429` limits. Grounded chat and integration tests run reliably via Groq (`CHAT_PROVIDER=groq`) while Gemini embeddings continue operating, though heavy concurrent ingestion can exhaust embedding quota too.
- **Deferred optional features:** Token-by-token streaming responses, interactive in-browser PDF page viewer/highlight overlays, OCR for scanned image-only PDFs, and the external submission demo video.
- **Major remaining risks:**
  - External provider retention/privacy policies on Gemini, Groq, and MongoDB Atlas apply to processed text outside ViralLens's database access controls.
  - Atlas Vector Search eventual consistency can briefly delay newly uploaded or replaced chunks right after ingestion reports `ready`.
  - Complex multi-column PDF tables rely on `pdf-parse` text ordering, which can introduce minor spacing/kerning artifacts in verbatim excerpts.
  - Auth/API rate limiters use Express in-memory stores per API instance rather than a shared Redis store.

## Verification

See [`TASKS.md`](TASKS.md) and [`FINAL_AUDIT.md`](FINAL_AUDIT.md) for executed checks (`npm run lint`, `npm run typecheck`, `vitest`, `npm run build`, Docker runtime & Playwright checks, and `CHAT_PROVIDER=groq` RAG/security integration suites).
