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

- Add full Playwright browser coverage and deeper API isolation tests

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
