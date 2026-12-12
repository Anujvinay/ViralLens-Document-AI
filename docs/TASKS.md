# Task status

## Completed

- Secure TypeScript Next.js/Express foundation and user-scoped MongoDB models
- PDF validation, page extraction, chunking, Gemini embeddings, grounded answers, and citation validation
- Document upload/list/delete plus frontend chat and citation previews
- Replacement-version API with processing state and active-version retirement guards
- Conversation creation, owned message retrieval, and conversation deletion invalidation
- Atlas vector index configuration and Docker configuration
- Explicit ESLint 9 + Next configuration

## Remaining

- Rerun the full real Gemini RAG and prompt-injection suites when provider quota is available. The latest Docker run stopped at HTTP 429 during chat; earlier synthetic runs passed before the final persistence fix.
- Optional enhancements deferred: streaming responses, PDF page viewer, document rename, and richer chat controls.

## Verification on 2026-12-12

- MongoDB actual ping passed against Atlas database `virallens`.
- Atlas `chunk_vector_index` reported `READY` with 3072 dimensions and the expected filters.
- Synthetic Atlas vector retrieval returned the inserted chunk with a positive score; synthetic data was deleted afterward.
- `npm run typecheck`: passed.
- `npm test -- --run --pool=threads --poolOptions.threads.singleThread=true`: passed, 2 tests.
- `npm run lint`: passed with ESLint 9 and Next rules; only the Next pages-directory informational message remains.
- `npm run build`: passed for API and Next.js.
- `docker compose build`: passed for API and web images.
- Docker runtime health: passed; API `/health` returned 200 on port 5000 and frontend returned 200 on port 3000.
- Replacement control and conversation history UI added to the workspace.
- API replacement/conversation ownership logic typechecked and unit-tested only; full integration/E2E coverage remains pending.
- Known non-blocking warning: CSS autoprefixer recommends `flex-end` for one alignment value.
- Build URL fix: `NEXT_PUBLIC_API_URL` is now passed at Docker build time and compiled frontend fallbacks/defaults consistently use port 5000.
- Independent report verification: the prior frontend/API port mismatch was genuine and is documented in `AI_USAGE.md`.
- Rebuilt/recreated Docker services; served bundle contains `http://localhost:5000`.
- Playwright browser smoke passed registration, authenticated workspace access, logout, and login.
- DESIGN.md implementation: IBM Plex typography, mineral-slate/petrol-teal tokens, optical mark, three-pane workspace, responsive source/library rail, complete message thread, sticky composer, consent disclosure, logout, and inline document/conversation controls.
- Browser screenshots reviewed at 1440x900, 768x900, and 390x844; all reported zero horizontal overflow.

## Document scope and multi-turn update

- Conversations now store selected document IDs. Chat validates every selected ID against the authenticated user's ready documents and restricts vector retrieval to their active versions.
- Follow-up retrieval incorporates recent questions; generation receives bounded prior turns as reference context only.
- Frontend shows document checkboxes, Select all / Deselect all, selected names in the composer, and restores scope on history selection. Message scrolling follows new content only when already near the bottom.
- Replacement and deletion invalidate saved cited answers; in-flight chat detects active-version changes before saving.
- Verified after change: ESLint passed, typecheck passed, two existing unit tests passed, local production build passed.
- This note was superseded by the audit-fix verification below.

## Independent audit fixes and final verification on 2026-12-12

- Read and preserved `AUDIT_REPORT.md` and the uncommitted document-scope work. Fixed long-title mobile header overflow, chat retry/error placement, orphan conversations, malformed ID and upload responses, replacement selection, deletion confirmation, citation invalidation by document ID, auth rate limiting/cookie clearing, tablet Library label, scroll control, and favicon.
- During replacement, the previous active version remains eligible for retrieval; new uploads without an active version remain excluded. Database-backed ownership/version/deletion scope test passed.
- Chat writes conversation and both messages in one MongoDB transaction after embedding/generation. Focused transaction test passed. The initial implementation lacked Mongoose `ordered:true` for multiple document creation; a real Docker RAG rerun exposed this, and it was fixed.
- `node scripts/api-validation.mjs` against the rebuilt Docker API passed unauthorized access, invalid ObjectIds, MIME 415, malformed multipart 400, oversized upload 413, and invalid chat input 400.
- `node --env-file=.env scripts/chat-failure-integration.mjs` passed against an isolated API with an intentionally invalid embedding model: no orphan conversation or partial messages after provider failure.
- `node --env-file=.env scripts/scroll-e2e.mjs` against the rebuilt Docker frontend passed 24-message scrolling, composer visibility, and 390px/320px long-title header/tab bounds.
- `node --env-file=.env scripts/chat-retry-e2e.mjs` against rebuilt Docker passed inline chat error, retained retry draft, no duplicate turn, replacement selection, and deletion Confirm/Cancel.
- Earlier `scripts/workspace-e2e.mjs` passed real registration, PDF upload, selected-document chat with citation, follow-up/history, logout/login, and 1440/768/390 viewport checks against the local updated workspace. An earlier real `scripts/rag-integration.mjs` passed A/B/both scope, follow-up, replacement, deletion, and cross-user rejection before the audit persistence change. The independent audit also recorded a passing security RAG run.
- `npm run lint`, `npm run typecheck`, unit tests (2/2), and local production build passed after audit fixes. The informational Next ESLint pages warning was removed by correcting the namespaced rule.
- Docker initially failed to build because `fonts.googleapis.com` DNS was unavailable inside the image. Local IBM Plex WOFF2 assets removed the build-time network dependency; `docker compose up -d --build` then passed and recreated both services. API-only rebuild after the transaction correction passed. Running API, frontend, and favicon each returned HTTP 200.
- Final real `scripts/rag-integration.mjs` on Docker ingested two PDFs and rejected cross-user selection, but Gemini returned HTTP 429 during chat. The security suite rerun also encountered provider quota. The API now returns a clear 429 message. Full real RAG after the transaction fix and malicious-document behavior remain unverified until quota recovers.
- Final post-fix `npm run lint`, `npm run typecheck`, 2/2 Vitest tests, and `npm run build` passed. The rebuilt Docker app passed browser registration, workspace access, logout, and login through `scripts/browser-smoke.mjs`.
- Captured and inspected the final 390px long-title screenshot in ignored `artifacts/mobile-final.png`; header menu and tabs remain visible, title truncates, and the composer remains in view.

## Groq answer provider and consent-based fallback on 2026-12-12

- Verified Groq API connectivity via `/openai/v1/models` and free-tier `qwen/qwen3.8-27b` chat completion (`200`).
- Added optional `groq` answer generation in `server/src/rag.ts` and `server/src/config.ts` while keeping Gemini `gemini-embedding-001` (`3072` dimensions) unchanged.
- Added `GET /api/ai-config`, explicit `provider` selection (`gemini` or `groq`), and consent-based `allowFallback` retry on Gemini HTTP `429` in `server/src/index.ts` and `web/app/workspace/page.tsx`, plus updated provider privacy disclosures.
- Verified `npm run typecheck`, `npm run lint` (`--max-warnings=0`), 5/5 Vitest tests in `server/src/rag.test.ts`, and `docker compose up -d --build`.
- End-to-end Docker verification passed against `http://localhost:3000` and `http://localhost:5000`: `GET /api/ai-config` (`provider: gemini`, `fallbackAvailable: true`), explicit Groq chat with grounded `[1]` citation, Gemini `429` requiring consent before Groq fallback (`fallbackUsed: true`), and Playwright browser chat answer with citation.

## Final citation, popover UI, and greeting verification on 2026-12-12

- Normalized `[n]` citations in `server/src/rag.ts` (`normalizeCitations`) and added `index` on `messageSchema.citations` in `server/src/models.ts` so non-consecutive LLM citations (such as `[2]`, `[4]`) remap consistently to `[1]`, `[2]` in both answer text and persisted citations.
- Added `web/app/workspace/citations.ts` to preserve matching citation numbers on both new indexed messages and previously saved conversations without stored `index` fields.
- Replaced the always-visible `Sources (N)` list in `web/app/workspace/page.tsx` with compact inline clickable `[n]` citation buttons and an accessible `role="dialog"` popover (`Escape` and outside-click dismissible), keeping source details hidden by default.
- Added local standalone-greeting handling (`isSimpleGreeting`) in `server/src/rag.ts` and `server/src/index.ts` before `embed()`/`answer()`, responding with `"Hello! How can I help you with your documents today?"` with zero Gemini or Groq API quota consumed.
- Verified `npm run lint` (`--max-warnings=0`), `npm run typecheck`, 12/12 Vitest tests (`server/src/rag.test.ts` 9 tests + `web/app/workspace/citations.test.ts` 3 tests), and `npm run build`.
- Rebuilt and recreated Docker services (`docker compose up -d --build`). Passed `CHAT_PROVIDER=groq node scripts/rag-integration.mjs`, `CHAT_PROVIDER=groq node scripts/security-integration.mjs`, `node scripts/api-validation.mjs`, and Playwright desktop (`1440x900`) + mobile (`390x844`) greeting/popover checks.

## Final UI, theme, Markdown, local identity/capability, and readiness verification on 2026-12-12

- Implemented Light, Dark, and System themes (`web/app/theme.tsx`, `web/app/layout.tsx`, `web/app/globals.css`) persisted in `localStorage` (`vl_theme`) with synchronous `<head>` pre-hydration application to avoid theme flashing or hydration mismatch.
- Refined collapsible left conversation sidebar & right document library (`web/app/workspace/page.tsx`), independent pane scrolling, scroll-to-bottom control, removed `"You"` / `"ViralLens"` message headers, added empty-thread document-derived prompt suggestions, auto-resizing composer textarea, `ArrowUp` send control, `Paperclip` attachment trigger, inline question edit, answer regenerate, message copy, conversation search, and inline conversation rename (`PATCH /api/conversations/:id`).
- Added atomic `truncateFrom` support in `POST /api/chat` (`server/src/index.ts`) and expanded `localQuickReply()` (`server/src/rag.ts`) for local standalone greeting, assistant identity (`"I'm ViralLens, your AI document assistant."`), and capability responses without consuming Gemini or Groq quota, plus deterministic `'New conversation'` titling from the first substantive question.
- Added safe zero-HTML Markdown rendering (`web/app/workspace/markdown.tsx`, `web/app/workspace/markdown.test.ts`) supporting headings, bold, italic, lists, blockquotes, tables, inline/fenced code, `http/https/mailto`-restricted links, and clustered adjacent inline citations (`[1] [2]`).
- Updated `scripts/rag-integration.mjs` (Atlas index retry loop on document replacement), `scripts/chat-retry-e2e.mjs`, and `scripts/workspace-e2e.mjs` (`getByRole('textbox', { name: 'Question' })`, `'Send message'`, `.inline-cite`).
- Inspected 8 desktop/tablet/mobile (`1440x900`, `768x900`, `390x844`, `320x568`) screenshots with `gravitas-visual-critic` + Unslop; fixed the caught `320px` composer placeholder clip via `@media (max-width: 480px)` `min-height: 46px` in `web/app/globals.css` and verified `overflow: 0` in `p2-mobile-light-320-fixed.png`.
- Rebuilt Docker (`docker compose up -d --build web`) and verified after the final code/CSS edit: `npm run lint` (`--max-warnings=0`), `npm run typecheck`, `vitest` (14/14 tests across `server/src/rag.test.ts`, `web/app/workspace/markdown.test.ts`, `web/app/workspace/citations.test.ts`), Next.js + TypeScript production build (inside Docker build), `GET /health` (`{"ok":true}`), `chat-retry-e2e.mjs` (`failed-chat-inline-error-retry-no-duplicate:ok`, `replacement-preserves-selected-scope:ok`, `document-delete-confirm-cancel:ok`), and `320x568` composer layout metrics. Earlier pre-CSS-tweak container runs verified `api-validation.mjs`, `version-scope-integration.mjs`, `transaction-smoke.mjs`, `scroll-e2e.mjs`, `browser-smoke.mjs`, `CHAT_PROVIDER=groq node scripts/rag-integration.mjs`, `CHAT_PROVIDER=groq node scripts/security-integration.mjs`, and full theme/Markdown/XSS/edit/regenerate Playwright checks (`verify_phase2.mjs`).

## RAG consistency audit & repository cleanup on 2026-12-12

- Investigated and resolved intermittent 36-page PDF accuracy drops (`working hours`, `G5` bonus rates): added geometry-aware PDF table extraction (`extractPdfPageText`), newline-safe chunking (`chunkPages`), `waitForVectorIndex()` readiness sync, standalone vs. contextual retrieval routing (`buildRetrievalQuery`), hybrid exact-code/phrase + multi-document reranking (`rerankEvidence`), `temperature: 0`, and `{ createdAt: 1, _id: 1 }` deterministic message sorting.
- Refactored backend `server/src/` into `config/`, `middleware/`, `models/`, `routes/`, `services/`, `validators/`, and `types/`, eliminating raw `any` types on DB/PDF pipelines and adding Mongoose model hot-reload guards.
- Refactored `web/app/workspace/page.tsx` and `web/app/page.tsx` into cohesive UI components (`web/components/`), `useThemeMode` (`web/hooks/`), typed API client (`web/services/api.ts`), shared types (`web/types/`), and `web/lib/{citations,markdown}`.
- Organized verification suites into `tests/integration/*.mjs` and `tests/e2e/*.mjs`, moved supporting docs into `docs/`, removed unused `@hookform/resolvers`, `scripts/ui-screenshots.mjs`, `debug.log`, and old `artifacts/*.png`, and added Prettier (`.prettierrc`, `.prettierignore`, `format`, `format:check`).
- Rebuilt both Docker containers (`docker compose up -d --build`) and verified post-refactor: `format:check`, `lint` (`--max-warnings=0`), `typecheck`, `vitest` (18/18 unit tests), production build, and all integration/E2E suites (`api-validation.mjs`, `version-scope.mjs`, `transaction.mjs`, Groq `rag-pipeline.mjs`, Groq `security.mjs`, `auth-smoke.mjs`, `chat-retry.mjs`, `scroll-responsive.mjs`, and the 36-page + multi-doc E2E consistency suite).
