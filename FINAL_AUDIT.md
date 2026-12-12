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

| Check | Command / Scope | Observed Result |
| :--- | :--- | :--- |
| Lint | `npm run lint` (`eslint web/app server/src --max-warnings=0`) | Passed (0 warnings) |
| Typecheck | `npm run typecheck` (`server` + `web` `tsc --noEmit`) | Passed |
| Unit tests | `npm test -- --run --pool=threads --poolOptions.threads.singleThread=true` | Passed (`14/14` across `rag.test.ts` 9, `markdown.test.ts` 2, `citations.test.ts` 3) |
| Production & Docker build | `docker compose up -d --build web` (`tsc` + `next build web`) | Passed; `api-1` and `web-1` recreated and running |
| Health check | `GET http://localhost:5000/health` | `200 {"ok":true}` |
| Chat retry, replacement & delete | `API_URL=http://localhost:5000 WEB_URL=http://localhost:3000 node --env-file=.env scripts/chat-retry-e2e.mjs` | Passed (`failed-chat-inline-error-retry-no-duplicate:ok`, `replacement-preserves-selected-scope:ok`, `document-delete-confirm-cancel:ok`) |
| 320px composer fix check | Playwright `320x568` light mode against live `http://localhost:3000` | Passed (`overflow: 0`, `taHeight: 50`, `composerBottom: 568`, visual screenshot verified) |

### Executed Before Final 4-Line Mobile CSS & Test-Selector Edit (Same `server/` & `web/*.tsx` Runtime Code)

| Check | Command / Scope | Observed Result |
| :--- | :--- | :--- |
| API input validation | `node scripts/api-validation.mjs` | Passed (`invalid-object-ids:ok`, `mime-signature-multipart:ok`, `upload-size-limit:ok`, `chat-validation:ok`) |
| Version & ownership isolation | `node --env-file=.env scripts/version-scope-integration.mjs` | Passed (`active-version-during-replacement-ownership-deletion:ok`) |
| Chat transaction ordering | `node --env-file=.env scripts/transaction-smoke.mjs` | Passed (`chat-message-transaction:ok`) |
| Scroll & mobile header | `node --env-file=.env scripts/scroll-e2e.mjs` | Passed (`24-message-mobile-scroll-composer:ok`, `long-title-mobile-header-390-320:ok`) |
| Auth & smoke flow | `node scripts/browser-smoke.mjs` | Passed (`registration:ok`, `workspace: Upload a PDF to begin`, `login:ok`) |
| Full multi-PDF RAG suite (Groq) | `$env:CHAT_PROVIDER='groq'; node scripts/rag-integration.mjs` | Passed (`unauthorized:ok`, `two-pdf-ingestion:ok`, `cross-user-scope:ok`, `scoped-rag-followup-history:ok`, `replacement-stale-evidence:ok`, `deletion-scope:ok`) |
| Prompt injection & insufficient evidence (Groq) | `$env:CHAT_PROVIDER='groq'; node scripts/security-integration.mjs` | Passed (`document-prompt-injection-grounded-citation:ok`, `insufficient-evidence:ok`) |
| Theme, Markdown, XSS, local identity & 4 viewports | Playwright (`1440`, `768`, `390`, `320`) + `gravitas-visual-critic` blind review of 8 PNGs | Passed (`api-identity-rename-truncate:ok`, `phase2-ui-theme-markdown-responsive:ok`, `scriptsInBody: 0`, `badLinks: 0`, `0` console errors) |

### Not Re-Run Standalone
- `scripts/workspace-e2e.mjs`: Button/input selectors were updated (`Question` textbox, `Send message`, `.inline-cite`), and it was not re-executed because it uses the default Gemini chat provider without Groq fallback, which hits external `HTTP 429` quota on chat generation; the equivalent two-PDF, multi-turn, replacement, deletion, citation, and mobile workflows passed via `rag-integration.mjs`, `browser-smoke.mjs`, `scroll-e2e.mjs`, and `chat-retry-e2e.mjs`.

---

## 4. Remaining Limitations & Deferred Features

1. **External Gemini generation quota (`HTTP 429`):** Free-tier Gemini answer generation (`gemini-flash-latest`) continues returning `HTTP 429` under sustained live runs; Groq (`qwen/qwen3.8-27b`) via explicit selection or consent fallback and `gemini-embedding-001` (`3072` dims) handle RAG end-to-end.
2. **Atlas Search eventual consistency & PDF text kerning:** MongoDB Atlas Vector Search indexes newly ready/replaced chunks asynchronously over several seconds, and `pdf-parse` can emit minor intra-word spacing artifacts on synthetic/complex PDFs inside verbatim excerpts.
3. **In-memory rate limiting & external privacy:** Express rate limits reset on API container restart (`429 Too many requests` also protects `/api/auth/login` under rapid automated test runs from one IP). Uploaded text processed by Gemini/Groq and MongoDB Atlas remains subject to external provider retention terms.
4. **Deferred optional features:** Streaming token output, in-browser PDF page/highlight viewer, OCR for scanned image-only PDFs, and the external submission walkthrough video.
