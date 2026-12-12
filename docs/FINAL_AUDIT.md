# ViralLens Final Submission Readiness Audit

**Date:** 2026-12-12  
**Workspace:** `D:\ViralLens-Assignment`  
**Audit Method:** Gravitas evidence review, `gravitas-visual-critic` + Unslop inspection, security & secret hygiene audit, unit/integration/browser verification, and Docker runtime validation.

---

## 1. Verdict

**Ready for submission with documented external-quota and deferred-scope boundaries.**

ViralLens satisfies the assignment requirements in `ASSIGNMENT.pdf`: two-process TypeScript architecture (Next.js App Router frontend in `web/`, Express REST API in `server/`), user-scoped private multi-PDF RAG built on MongoDB Atlas Vector Search (`3072`-dim Gemini embeddings) with active-version replacement, deletion invalidation, multi-turn conversation persistence, consistent inline citation popovers, safe Markdown rendering, Light/Dark/System themes, and one-command Docker Compose startup (`docker compose up --build`).

---

## 2. Completed Features & Confirmed Fixes

1. **Workspace Layout, Responsive Shell & Theme System (`web/app/theme.tsx`, `web/app/layout.tsx`, `web/app/page.tsx`, `web/app/workspace/page.tsx`, `web/app/globals.css`)**
   - Light (`#f7f6f2`), Dark (`#161719` / `#212327` charcoal), and System theme switcher persisted in `localStorage` (`vl_theme`) with synchronous `<head>` pre-hydration initialization and `suppressHydrationWarning` to prevent FOUC and hydration mismatches across `/` and `/workspace`.
   - Collapsible left conversation sidebar and collapsible right document library expanding the centered reading column on desktop (`1440px`), slide-over drawer behavior on tablet (`768px`), and tabbed mobile layout (`390px` / `320px`) with independent scrollbars and a scroll-to-bottom control.
   - Removed `"You"` / `"ViralLens"` message headers; added empty-conversation suggested document questions, typing/generating indicator, auto-resizing textarea, `ArrowUp` send control, `Paperclip` upload trigger, message copy, inline question edit, answer regeneration, conversation search, and inline conversation rename.
   - **Visual defect caught & fixed:** `gravitas-visual-critic` flagged vertical placeholder clipping inside `.composer textarea` at `320x568` (`p2-mobile-light-320.png`). Fixed via `@media (max-width: 480px) { .composer textarea { min-height: 46px; } }` in `web/app/globals.css`, rebuilt Docker `web`, and confirmed full visibility (`overflow: 0`, `taHeight: 50`) on `320x568`.

2. **Safe Markdown & Citation Consistency (`web/app/workspace/markdown.tsx`, `web/app/workspace/citations.ts`, `server/src/rag.ts`, `server/src/models.ts`)**
   - Custom pure-React Markdown renderer supporting headings, bold, italic, lists, blockquotes, tables, inline/fenced code, and safe `http`/`https`/`mailto` links while escaping raw HTML/scripts (`<script>alert(1)</script>`) and blocking `javascript:` URLs.
   - Adjacent inline citation buttons (`[1] [2]`) separate cleanly in `.cite-cluster` and open accessible `role="dialog"` popovers (`Escape`/outside-click dismissible) while keeping source excerpts hidden by default.
   - `normalizeCitations()` and `resolveMessageCitations()` preserve matching 1-based indices across new messages and legacy stored turns.

3. **Local Quick Replies, Transactional Edit/Regenerate & Conversation Controls (`server/src/rag.ts`, `server/src/index.ts`)**
   - `localQuickReply()` handles standalone greetings (`Hi`/`Hello`), identity (`What is your name?`), and capability (`What can you do?`) prompts locally with zero Gemini/Groq API quota consumption, while forwarding factual and greeting-prefixed questions to RAG.
   - Added `PATCH /api/conversations/:id` (user-scoped Zod rename), deterministic initial conversation titling from the first substantive question, and `truncateFrom` inside `POST /api/chat` Mongoose transactions (`ordered: true`) so edit/regenerate operations stay atomic and preserve selected document scope.

4. **AI Architecture, Security & Secret Hygiene**
   - Preserved `gemini-embedding-001` (`3072` dimensions) + Atlas Vector Search filtering by `userId`, `documentId`, `versionId`, and `status`, plus explicit Gemini/Groq provider selection and consent-based `429` fallback.
   - Verified `git ls-files` tracks only `.env.example` (removed a duplicate `GROQ_API_KEY=` entry during final polish), `.env` is untracked, `git log --all` secret scan found zero real API keys or DB URIs, local IBM Plex fonts include SIL OFL 1.1 attribution (`web/fonts/NOTICE.md`), and E2E selectors in `scripts/chat-retry-e2e.mjs` and `scripts/workspace-e2e.mjs` were updated cleanly.

---

## 3. Verification Executed

### Executed After Final Code / CSS Edit (`web/app/globals.css` + Docker `web` rebuild)

| Check                            | Command / Scope                                                                                               | Observed Result                                                                                                                           |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------- |
| Lint                             | `npm run lint` (`eslint web/app server/src --max-warnings=0`)                                                 | Passed (0 warnings)                                                                                                                       |
| Typecheck                        | `npm run typecheck` (`server` + `web` `tsc --noEmit`)                                                         | Passed                                                                                                                                    |
| Unit tests                       | `npm test -- --run --pool=threads --poolOptions.threads.singleThread=true`                                    | Passed (`14/14` across `rag.test.ts` 9, `markdown.test.ts` 2, `citations.test.ts` 3)                                                      |
| Production & Docker build        | `docker compose up -d --build web` (`tsc` + `next build web`)                                                 | Passed; `api-1` and `web-1` recreated and running                                                                                         |
| Health check                     | `GET http://localhost:5000/health`                                                                            | `200 {"ok":true}`                                                                                                                         |
| Chat retry, replacement & delete | `API_URL=http://localhost:5000 WEB_URL=http://localhost:3000 node --env-file=.env scripts/chat-retry-e2e.mjs` | Passed (`failed-chat-inline-error-retry-no-duplicate:ok`, `replacement-preserves-selected-scope:ok`, `document-delete-confirm-cancel:ok`) |
| 320px composer fix check         | Playwright `320x568` light mode against live `http://localhost:3000`                                          | Passed (`overflow: 0`, `taHeight: 50`, `composerBottom: 568`, visual screenshot verified)                                                 |

### Executed Before Final 4-Line Mobile CSS & Test-Selector Edit (Same `server/` & `web/*.tsx` Runtime Code)

| Check                                              | Command / Scope                                                                            | Observed Result                                                                                                                                                   |
| :------------------------------------------------- | :----------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API input validation                               | `node scripts/api-validation.mjs`                                                          | Passed (`invalid-object-ids:ok`, `mime-signature-multipart:ok`, `upload-size-limit:ok`, `chat-validation:ok`)                                                     |
| Version & ownership isolation                      | `node --env-file=.env scripts/version-scope-integration.mjs`                               | Passed (`active-version-during-replacement-ownership-deletion:ok`)                                                                                                |
| Chat transaction ordering                          | `node --env-file=.env scripts/transaction-smoke.mjs`                                       | Passed (`chat-message-transaction:ok`)                                                                                                                            |
| Scroll & mobile header                             | `node --env-file=.env scripts/scroll-e2e.mjs`                                              | Passed (`24-message-mobile-scroll-composer:ok`, `long-title-mobile-header-390-320:ok`)                                                                            |
| Auth & smoke flow                                  | `node scripts/browser-smoke.mjs`                                                           | Passed (`registration:ok`, `workspace: Upload a PDF to begin`, `login:ok`)                                                                                        |
| Full multi-PDF RAG suite (Groq)                    | `$env:CHAT_PROVIDER='groq'; node scripts/rag-integration.mjs`                              | Passed (`unauthorized:ok`, `two-pdf-ingestion:ok`, `cross-user-scope:ok`, `scoped-rag-followup-history:ok`, `replacement-stale-evidence:ok`, `deletion-scope:ok`) |
| Prompt injection & insufficient evidence (Groq)    | `$env:CHAT_PROVIDER='groq'; node scripts/security-integration.mjs`                         | Passed (`document-prompt-injection-grounded-citation:ok`, `insufficient-evidence:ok`)                                                                             |
| Theme, Markdown, XSS, local identity & 4 viewports | Playwright (`1440`, `768`, `390`, `320`) + `gravitas-visual-critic` blind review of 8 PNGs | Passed (`api-identity-rename-truncate:ok`, `phase2-ui-theme-markdown-responsive:ok`, `scriptsInBody: 0`, `badLinks: 0`, `0` console errors)                       |

### Not Re-Run Standalone

- `scripts/workspace-e2e.mjs`: Button/input selectors were updated (`Question` textbox, `Send message`, `.inline-cite`), and it was not re-executed because it uses the default Gemini chat provider without Groq fallback, which hits external `HTTP 429` quota on chat generation; the equivalent two-PDF, multi-turn, replacement, deletion, citation, and mobile workflows passed via `rag-integration.mjs`, `browser-smoke.mjs`, `scroll-e2e.mjs`, and `chat-retry-e2e.mjs`.

---

## 4. Remaining Limitations & Deferred Features

1. **External Gemini generation quota (`HTTP 429`):** Free-tier Gemini answer generation (`gemini-flash-latest`) continues returning `HTTP 429` under sustained live runs; Groq (`qwen/qwen3.8-27b`) via explicit selection or consent fallback and `gemini-embedding-001` (`3072` dims) handle RAG end-to-end.
2. **Atlas Search eventual consistency & PDF text kerning:** MongoDB Atlas Vector Search indexes newly ready/replaced chunks asynchronously over several seconds, and `pdf-parse` can emit minor intra-word spacing artifacts on synthetic/complex PDFs inside verbatim excerpts.
3. **In-memory rate limiting & external privacy:** Express rate limits reset on API container restart (`429 Too many requests` also protects `/api/auth/login` under rapid automated test runs from one IP). Uploaded text processed by Gemini/Groq and MongoDB Atlas remains subject to external provider retention terms.
4. **Deferred optional features:** Streaming token output, in-browser PDF page/highlight viewer, OCR for scanned image-only PDFs, and the external submission walkthrough video.

---

## 5. Focused 36-Page RAG Consistency Audit (`Gravitas` + `mongodb-search-and-ai`)

**Trigger:** Manual testing with a 36-page PDF produced occasional incorrect or missing answers for working hours and `G5` bonus rates on initial requests while subsequent requests returned correct answers.

### Inspected Index & Verified Root Causes

MongoDB Atlas inspection confirmed version `8.0.40-patch-1d3ae863dea` with `chunk_vector_index` (`vectorSearch`, `3072` dimensions, `cosine`, filter paths `userId`, `versionId`, `status`). Three compounding defects were reproduced and confirmed:

1. **Multi-turn query dilution (`server/src/index.ts`):** `searchText` unconditionally concatenated the last two user turns onto `q.question`. In a 36-page synthetic PDF diagnostic (`diag_rag_36p.mjs`), standalone `"What is the G5 bonus rate?"` ranked Page 27 #1 (`0.8494`, `14.5%`), whereas concatenating an earlier working-hours turn shifted the embedding (`0.8759–0.8806` on distractor pages), pushed Page 27 outside top 6, and caused `"cannot find the answer"`.
2. **Low ANN recall budget, missing lexical discrimination & multi-doc starvation (`server/src/rag.ts`):** `vectorSearch()` queried `numCandidates: 60` (`limit: 6`) without identifier/phrase reranking or multi-document slot reservation, leaving narrow `~0.01` cosine margins on `"working hours"` and exposing exact codes (`G5`) to HNSW ranking variance. Also `Message.find(...).sort({ createdAt: 1 })` lacked an `_id: 1` tie-breaker for same-millisecond transactional message pairs, and prior `"I couldn't find that..."` / greeting turns were fed into `previous`.
3. **PDF table flattening & post-ready `mongot` sync race (`server/src/ingest.ts`, `server/src/rag.ts`):** `content.items.map(x => x.str).join(' ')` + `cleanUntrustedText` stripped `(x, y)` row/column geometry and `\n` line breaks (`test_pdf_extract.mjs`), merging adjacent rows without column delimiters or kerning tolerance. `processPdf()` also set `status: 'ready'` immediately after MongoDB insert before Atlas Vector Search finished indexing newly inserted chunks, creating a temporary miss window resolved on subsequent requests.

### Implemented Fixes (Modularized Paths After Refactor)

- **Geometry-aware PDF table extraction & newline-safe chunking (`server/src/services/pdf.service.ts`, `server/src/services/ingest.service.ts`):** Added `extractPdfPageText()` (groups visual rows by `y`, sorts by `x`, merges kerning fragments `gap <= 1.2`, inserts `|` on table column gaps `>= 14`), updated `cleanUntrustedText()` and `chunkPages()` to preserve `\n` row structure and split along newline/word boundaries cleanly, and added `waitForVectorIndex()` in `processPdf()` (zero-API-cost `$vectorSearch` readiness poll capped at 15s using the first chunk embedding) before flipping `Document.status` to `'ready'`.
- **Standalone vs. contextual retrieval & clean history (`server/src/services/rag.service.ts`, `server/src/routes/chat.routes.ts`):** Added `isContextualFollowUp()`, `buildRetrievalQuery()`, and `filterRelevantHistory()` so standalone questions embed without unrelated prior-turn dilution, genuine anaphoric/elliptical follow-ups (`"What about G6?"`, `"What is the stretch cap for it?"`) resolve against only the single preceding substantive user turn, invalidated/greeting/miss pairs are omitted from LLM context, and `Message.find` sorts deterministically by `{ createdAt: 1, _id: 1 }`.
- **Scoped hybrid reranking & multi-doc balance (`server/src/services/rag.service.ts`):** Increased `vectorSearch()` recall (`limit = 8`, `candidateLimit = Math.max(48, limit * 6)`, `numCandidates = Math.max(400, candidateLimit * 10)`), set deterministic `temperature: 0` on Gemini/Groq generation with explicit table-row reading instruction, and added `rerankEvidence()` boosting exact query terms, bigrams, and alphanumeric codes (`G5`) while capping single-doc dominance when multiple selected docs return relevant matches (`>= topVector - 0.15`).

---

## 6. Final Repository Cleanup & Gravitas Architecture Review

### Structural Improvements & Cleanup

- **Backend modularization (`server/src/`):** Separated `app.ts` and `index.ts` from `config/` (`env.ts`, `db.ts`), `models/index.ts`, `middleware/` (`auth.ts`, `security.ts`, `upload.ts`), `validators/schemas.ts`, `routes/` (`auth.routes.ts`, `documents.routes.ts`, `chat.routes.ts`), `services/` (`pdf.service.ts`, `ingest.service.ts`, `rag.service.ts`), and `types/domain.ts`, removing unnecessary `any` types on DB/PDF pipelines and adding Mongoose hot-reload guards.
- **Frontend modularization (`web/`):** Split `web/app/workspace/page.tsx` and `web/app/page.tsx` into `components/` (`BrandMark`, `ThemeControls`, `ConversationSidebar`, `DocumentLibrary`, `EmptyThread`, `UserMessage`, `AssistantMessage`, `CitationPopover`, `ChatComposer`), `hooks/useThemeMode.ts`, `services/api.ts`, `lib/{citations,markdown}`, and `types/workspace.ts`, eliminating duplicated brand SVGs, fetch error handling, and selector helpers while preserving 100% visual and interactive parity.
- **Repository hygiene:** Moved integration/E2E suites into `tests/integration/*.mjs` and `tests/e2e/*.mjs`, moved supporting docs into `docs/`, captured synthetic Light/Dark screenshots (`docs/screenshots/`), removed unused `@hookform/resolvers`, removed obsolete `scripts/ui-screenshots.mjs`, `debug.log`, and `artifacts/`, added Prettier (`.prettierrc`, `.prettierignore`, `format`, `format:check`), and expanded ESLint to cover `web`, `server/src`, and `tests`.

### Final Post-Refactor Verification (Rebuilt `api` & `web` Containers)

| Check                                 | Command / Scope                                                                        | Observed Result                                                                                                                                                                       |
| :------------------------------------ | :------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Formatting, ESLint & TypeScript       | `npm run format:check`, `npm run lint`, `npm run typecheck`                            | Passed (`0` warnings, `0` TS errors across `web`, `server/src`, `tests`)                                                                                                              |
| Unit tests                            | `npm test -- --run --pool=threads --poolOptions.threads.singleThread=true`             | Passed (`18/18` across `server/src/rag.test.ts`, `web/lib/citations.test.ts`, `web/lib/markdown.test.ts`)                                                                             |
| Full Docker Compose rebuild           | `docker compose up -d --build`                                                         | Passed (`api` and `web` images rebuilt cleanly and restarted)                                                                                                                         |
| API validation, scope & transactions  | `api-validation.mjs`, `version-scope.mjs`, `transaction.mjs`                           | Passed (`invalid-object-ids`, `mime-signature-multipart`, `upload-size-limit`, `chat-validation`, `active-version-during-replacement-ownership-deletion`, `chat-message-transaction`) |
| RAG isolation, replacement & security | `CHAT_PROVIDER=groq node tests/integration/rag-pipeline.mjs` + `security.mjs`          | Passed (all 6 RAG gates + prompt-injection rejection + insufficient-evidence checks)                                                                                                  |
| 36-page + multi-doc E2E (zero sleep)  | `verify_36p_api.mjs` (Groq)                                                            | Passed (`36p-consistency-and-multidoc:ok`: hours p.14 `09:00 to 17:30`, standalone G5 p.27 `14.5%`, G6 `18.0%`, cap `25.0%`, multi-doc `regional-addendum.pdf` + `handbook-36p.pdf`)  |
| Browser E2E & responsive checks       | `tests/e2e/auth-smoke.mjs`, `chat-retry.mjs`, `scroll-responsive.mjs`, README captures | Passed (`registration`, `login`, retry/no-duplicate, replacement scope, delete confirm/cancel, 24-message mobile scroll, `390px`/`320px` header, `workspace-light/dark.png`)          |
| Not re-executed standalone            | `tests/e2e/workspace.mjs`                                                              | Selector updated (`Question` textbox, `Send message`, `.inline-cite`); skipped live run because default Gemini chat returns HTTP `429`                                                |
