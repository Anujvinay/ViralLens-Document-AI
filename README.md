# ViralLens

ViralLens is a PDF evidence workspace: upload multiple documents, select the documents for a conversation, ask follow-up questions, and inspect page-level citations.

## Run locally

1. Copy `.env.example` to `.env` and fill in MongoDB Atlas, JWT, and Gemini credentials.
2. Install dependencies with `npm install`.
3. Start both applications with `npm run dev`.
4. Open `http://localhost:3000`.

The API listens on `http://localhost:5000`. Create the Atlas Vector Search index on the `chunks` collection using [`ATLAS_VECTOR_INDEX.json`](ATLAS_VECTOR_INDEX.json). The configured embedding dimensions must match the selected Gemini embedding model.

The service validates document ownership and active versions on every chat request. Selected document IDs are stored with each conversation and enforced in Atlas Vector Search. Embeddings always use Gemini (`3072` dimensions). Answer generation uses `AI_PROVIDER` (`gemini` or `groq`); when `AI_PROVIDER=gemini` and `GROQ_API_KEY` is configured (`AI_FALLBACK_PROVIDER` not set to `none`), Groq is offered only on explicit per-request consent or explicit provider selection. The workspace discloses active provider processing before upload and in the composer; do not upload confidential material without approval to use those providers.

For Docker, run `docker compose up --build`; the API health endpoint is `http://localhost:5000/health` and the web app is `http://localhost:3000`. IBM Plex fonts and their [license notice](web/fonts/NOTICE.md) are included locally so the image builds without Google Fonts access. Set `COOKIE_SECURE=true` when serving over HTTPS; local HTTP uses `false`.

## Design and limitations

The UI uses a mineral-slate palette, petrol-teal accent, and local IBM Plex fonts. External AI processing means uploaded text may be retained or processed under provider terms; the application does not promise confidentiality beyond its own access controls. During replacement, the prior active version remains searchable until the new version is ready. At activation, old citations are invalidated and retired chunks are removed. A concurrent deletion or replacement rejects an in-flight answer before it can be reused.

## Verification

Verified commands and results are recorded in `TASKS.md`. Run `npm run lint`, `npm run typecheck`, `npm test -- --run --pool=threads --poolOptions.threads.singleThread=true`, and `npm run build`. Against running Compose services, run `node scripts/api-validation.mjs`, `node --env-file=.env scripts/version-scope-integration.mjs`, `node --env-file=.env scripts/transaction-smoke.mjs`, `node --env-file=.env scripts/scroll-e2e.mjs`, `node --env-file=.env scripts/chat-retry-e2e.mjs`, `node scripts/rag-integration.mjs`, and `node scripts/security-integration.mjs`. Browser test scripts accept `WEB_URL` and `API_URL`; API scripts accept `API_URL`. Real RAG tests require Atlas Search indexing time and available Gemini quota.

## Demo script

Register → upload two synthetic PDFs → select A, then B, then both → ask a follow-up in the same conversation → reopen history and check scope → expand a citation and verify the page excerpt → replace A and verify its new version → confirm deletion of B and verify it is unavailable.
