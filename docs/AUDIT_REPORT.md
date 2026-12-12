# ViralLens Regression & Code Audit Report

**Audit Date:** 2026-12-12
**Target:** `D:\ViralLens-Assignment` (commit `21eab96` + uncommitted Codex workspace changes)
**Scope:** Git status, Docker parity & rebuild, regression checks, security/functionality review, Unslop visual inspection (`1440x900`, `768x900`, `390x844`), and `ASSIGNMENT.pdf` compliance. No application source files or credentials were modified.

---

## 1. Workspace State & Docker Parity

- **Uncommitted Changes Preserved:**
  - Modified: `ARCHITECTURE.md`, `TASKS.md`, `server/src/models.ts`, `server/src/rag.ts`, `server/src/ingest.ts`, `server/src/index.ts`, `web/app/globals.css`, `web/app/workspace/page.tsx`.
  - Untracked: `scripts/rag-integration.mjs`, `scripts/security-integration.mjs`, `scripts/workspace-e2e.mjs`, `scripts/scroll-e2e.mjs`.
- **Docker Rebuild Performed:** At audit start, running containers (`created 2026-12-12T08:55:16Z`) were running committed `21eab96` without the uncommitted document-scope/multi-turn changes (`api_has_documentIds: false`). Both services were rebuilt and recreated via `docker compose up -d --build`, after which `virallens-assignment-api-1` confirmed `api_has_documentIds: true` and `GET http://localhost:5000/health` returned `200 {"ok":true}`.

---

## 2. Regression & Verification Results

| Check                           | Target                                                                       | Result       | Evidence / Scope                                                                                                                                                                                                                    |
| :------------------------------ | :--------------------------------------------------------------------------- | :----------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Typecheck                       | `npm run typecheck`                                                          | Pass         | `tsc -p server/tsconfig.json --noEmit && tsc -p web/tsconfig.json --noEmit` exited `0`                                                                                                                                              |
| Lint                            | `npm run lint`                                                               | Pass         | ESLint 9 (`--max-warnings=0`) exited `0`                                                                                                                                                                                            |
| Unit tests                      | `npm test -- --run --pool=threads --poolOptions.threads.singleThread=true`   | Pass (2/2)   | `server/src/rag.test.ts` passed (`chunkPages` overlap + untrusted instruction preservation)                                                                                                                                         |
| RAG isolation                   | `API_URL=http://localhost:5000 node scripts/rag-integration.mjs`             | Pass         | Passed `unauthorized:ok`, `two-pdf-ingestion:ok`, `cross-user-scope:ok`, `scoped-rag-followup-history:ok`, `replacement-stale-evidence:ok`, `deletion-scope:ok` against rebuilt Docker API                                          |
| Security RAG                    | `API_URL=http://localhost:5000 node scripts/security-integration.mjs`        | Pass         | Passed `document-prompt-injection-grounded-citation:ok` and `insufficient-evidence:ok` against rebuilt Docker API                                                                                                                   |
| Cross-user conv + 24-msg scroll | Scratch Playwright + API harness against `localhost:3000` / `localhost:5000` | Partial Fail | Cross-user `GET`/`DELETE` conv returned `404`; 24-msg scroll (`topBefore=0`, `topAfter=0`, `scrollGap=0`) passed, but caught `500` on invalid ObjectIds / non-PDF MIME and `390px` header overflow                                  |
| Browser visual audit            | `http://localhost:3000` & `/workspace` (`1440x900`, `768x900`, `390x844`)    | Partial Fail | Desktop auth/workspace/citations and `768x900` have `scrollWidth <= innerWidth`, but live `POST /api/chat` hit one `500` (orphan empty conversation), `/favicon.ico` returned `404`, and `390x844` header overflowed on long titles |

---

## 3. Defects Found (Ranked by Severity)

### Critical

1. **Mobile (`390x844`) header overflows horizontally on long conversation titles**
   - **Location:** `web/app/globals.css:1,3`, `web/app/workspace/page.tsx:22`
   - **Evidence:** In live `390x844` inspection with a 52-character conversation title, `.top-left` (`display: flex` without `min-width: 0; flex: 1`) expanded to `right: 412px`, pushing `.mobile-tabs` (`Chat | Library (0)`) off-screen (`left: 412px`). Switching to `Library` shifted the header horizontally so the menu button clipped off the left edge and `Library (0)` wrapped onto two lines outside its track (`white-space: nowrap` missing).
   - **Recommended Fix:** Set `.workspace-top { gap: 8px; overflow: hidden; }`, `.top-left { flex: 1; min-width: 0; }`, `.top-left strong { min-width: 0; }`, and `.mobile-tabs { flex: none; }` with `.mobile-tabs button { white-space: nowrap; }` in `web/app/globals.css`.

### High

2. **Failed `POST /api/chat` persists an orphaned empty conversation and strands the optimistic user message**
   - **Location:** `server/src/index.ts:14`, `web/app/workspace/page.tsx:20`
   - **Evidence:** `server/src/index.ts:14` executes `Conversation.create(...)` before `embed()`, `vectorSearch()`, `answer()`, and `Message.create(...)`. During live browser testing on `http://localhost:3000/workspace`, a `POST /api/chat` failure (`500 Internal server error`) persisted `"How many casual leaves are allowed?"` in MongoDB with zero messages. On the client, `ask()` appends `{role:'user', content:text}` before `fetch()` without rollback on error, and calls `setError(...)`, which renders inside `.source-rail` (`Library`) instead of the Chat pane (hidden behind a drawer/tab on tablet and mobile).
   - **Recommended Fix:** Create the `Conversation` document only after `answer()` and the version recheck succeed (or delete a newly created empty conversation in `catch`). In `web/app/workspace/page.tsx`, surface chat errors inline inside `.center-pane` above `.composer` and either roll back the failed optimistic turn or attach a retry state.

3. **Malformed `:id` route parameters return `500 Internal server error` (unhandled Mongoose `CastError`)**
   - **Location:** `server/src/index.ts:10,12,13,16,17`
   - **Evidence:** Unlike `POST /api/chat` (`index.ts:14`), which validates ObjectIds via `.regex(/^[a-f0-9]{24}$/i)`, `GET /api/documents/:id`, `POST /api/documents/:id/versions`, `DELETE /api/documents/:id`, `GET /api/conversations/:id/messages`, and `DELETE /api/conversations/:id` pass `req.params.id` directly to Mongoose. Executed requests to `/api/documents/not-an-object-id` (`GET` and `DELETE`) and `/api/conversations/not-an-object-id(/messages)` all returned `500 {"error":"Internal server error"}`.
   - **Recommended Fix:** Validate `req.params.id` with `/^[a-f0-9]{24}$/i` (returning `400 Invalid id` or `404`) via a shared helper/middleware before querying Mongoose.

4. **Busboy MIME and file-size upload rejections return `500` instead of `400` / `413` / `415`**
   - **Location:** `server/src/index.ts:3,11,12,18`
   - **Evidence:** `parsePdfUpload` rejects non-PDF MIME types (`Error('Only PDF uploads are accepted')`) and oversized files (`Error('File exceeds configured size limit')`). The error middleware (`index.ts:18`) only maps `z.ZodError` to `400` and falls through to `500 Internal server error`. Executed `POST /api/documents` with `text/plain` returned `500 {"error":"Internal server error"}` (whereas an `application/pdf` payload lacking `%PDF-` returned `400 {"error":"Invalid PDF signature"}`).
   - **Recommended Fix:** Use a typed `HttpError` (status `415`/`400` for invalid MIME, `413` for size limit) and handle it in the error middleware.

5. **Document replacement silently deselects the active document; `Delete` lacks confirmation and mis-updates client citations**
   - **Location:** `web/app/workspace/page.tsx:11,19,22`
   - **Evidence:** During replacement, document `status` changes to `'processing'`, and `load()` (`line 11`) runs `setSelected(old => old.filter(id => list.some(x => x._id === id && x.status === 'ready')))`, dropping the replaced document from `selected` without restoring it when it returns to `'ready'`. Additionally, `deleteDocument` (`line 22`) deletes immediately with no confirmation (unlike `deleteConversation`), and `line 19` strips citations by `documentName` instead of `documentId` and leaves stale answer text until reload.
   - **Recommended Fix:** Preserve `selected` IDs across `processing` transitions (re-validating only on delete or `failed`), add inline `Confirm / Cancel` to `deleteDocument`, include `documentId` on the frontend `Citation` type, and reload active conversation messages after replacement/deletion completes.

### Medium

6. **Auth rate limiting, logout cookie attributes, CSRF `Origin` gap, and `NODE_ENV` cookie coupling**
   - **Location:** `server/src/index.ts:2,4,8`, `server/src/auth.ts:3`, `Dockerfile:12`
   - **Evidence:**
     - `/api/auth/login` and `/api/auth/register` share the global 100 requests/min limiter (`index.ts:2`) with no tighter brute-force threshold.
     - `res.clearCookie('vl_session')` (`index.ts:8`) omits `{ httpOnly: true, sameSite: 'lax', secure: env.NODE_ENV === 'production' }`, which can prevent clearing `Secure` cookies in strict browsers under HTTPS.
     - Origin middleware (`index.ts:4`) checks `req.get('origin') && req.get('origin') !== env.FRONTEND_URL`, allowing `POST`/`DELETE` requests that omit `Origin`; meanwhile `SameSite=lax` treats different ports on `localhost` (`3000` vs `5000`) as same-site.
     - `Dockerfile:12` sets `ENV NODE_ENV=production`, while `.env` overrides `NODE_ENV=development` (`env_file: .env`) so `auth.ts:3` keeps `secure: false` for local HTTP Docker; running Express with `NODE_ENV=production` over local HTTP or `NODE_ENV=development` in production couples deployment security to environment mode.
   - **Recommended Fix:** Add a stricter rate limiter on `/api/auth/login` and `/api/auth/register`, pass matching cookie options to `res.clearCookie`, require a valid `Origin` (or custom CSRF header/token) on cookie-authenticated state-changing endpoints, and add an explicit `COOKIE_SECURE` boolean env flag decoupled from `NODE_ENV`.

7. **Responsive UI polish, copy/label mismatch, and hardcoded ports in E2E scripts**
   - **Location:** `web/app/workspace/page.tsx:22`, `web/app/globals.css:1,2,6,7`, `scripts/workspace-e2e.mjs:9`, `scripts/scroll-e2e.mjs:7,18`
   - **Evidence:**
     - Tablet (`768x900`) drawer trigger reads `Sources (1)`, while copy and mobile tabs call the panel `Library` (and inline citations also use `Sources (1)`).
     - `workspace/page.tsx:22` shows `Select all` / `Deselect all` enabled even when `readyCount === 0`, renders a duplicate `Mark` icon in `.workspace-top` on desktop/tablet, and still shows the full dropzone when `readyCount > 0` on a new conversation.
     - On `390x844`, `.scroll-bottom` (`bottom: 112px`) overlaps the top border of `.composer-box`, and desktop/mobile render `GET /favicon.ico -> 404`.
     - `scripts/workspace-e2e.mjs` and `scripts/scroll-e2e.mjs` hardcode `3001`/`5001` instead of defaulting to `3000`/`5000` or reading `WEB_URL`/`API_URL`.
   - **Recommended Fix:** Rename the tablet trigger to `Library (${docs.length})`, disable `Select all`/`Deselect all` when `readyCount === 0`, hide `.top-left .optical-mark` above `767px`, raise `.scroll-bottom` `bottom` to `124px` (or position above `.composer`), add `web/app/icon.svg`, and parameterize `WEB_URL` / `API_URL` in the scripts.

---

## 4. Assignment Compliance & Feature Status

- **Core `ASSIGNMENT.pdf` Requirements:** Met across the full stack (from-scratch Next.js + Express + TypeScript RAG, user auth, private per-user data/vector scoping, page-level citations, version replacement retiring old chunks, deletion cleanup, single-command `docker compose up --build`, `README.md`, `AI_USAGE.md`). _(Note: the assignment's demo video deliverable is external to the repository and not assessed.)_
- **Implemented Advanced Features:**
  - `DESIGN.md` full visual overhaul (mineral-slate / petrol-teal palette, `IBM Plex Sans`/`Mono`, 3-pane desktop & responsive tablet/mobile layouts, optical mark, expandable left-ruled citations).
  - Conversation-scoped document selection (`documentIds` stored in MongoDB, validated per request, checkboxes + `Select all` / `Deselect all`, scope bar in composer, restored on conversation switch).
  - Multi-turn conversation retrieval (`[...last2Users, question]`) and bounded generation history (`history.slice(-6)`), full message thread rendering, and smart auto-scroll + `Scroll to bottom` button.
  - Replacement and deletion citation invalidation (`ingest.ts:6`, `index.ts:13`) plus in-flight version-change `409` guard (`index.ts:14`).
- **Remaining / Pending Items:**
  - Fix the 7 defects in Section 3 (especially mobile header overflow, failed-chat orphan cleanup/error placement, ObjectId/upload `500` handling, and replacement selection preservation).
  - Re-run `scripts/workspace-e2e.mjs` and `scripts/scroll-e2e.mjs` against `http://localhost:3000` / `5000` after parameterization.
  - Optional deferred chat enhancements noted in `TASKS.md`: response streaming, PDF page previewer, and keyboard shortcut / document rename controls.
