# ViralLens

ViralLens is a private PDF evidence workspace: upload a document, ask a natural-language question, and inspect the page-level sources supporting the answer.

## Run locally

1. Copy `.env.example` to `.env` and fill in MongoDB Atlas, JWT, and Gemini credentials.
2. Install dependencies with `npm install`.
3. Start both applications with `npm run dev`.
4. Open `http://localhost:3000`.

The API listens on `http://localhost:4000`. Create the Atlas Vector Search index on the `chunks` collection using [`ATLAS_VECTOR_INDEX.json`](ATLAS_VECTOR_INDEX.json). The configured embedding dimensions must match the selected Gemini embedding model.

The service checks ownership and active version state before vector retrieval. Uploaded PDFs are processed by Gemini for embeddings; document text is sent to Google under the configured provider's terms. The UI should disclose this before upload in a production deployment.

## Design and limitations

The UI uses a quiet evidence-room palette and editorial typography so sources, status, and actions stay legible. The server is intentionally a single API rather than microservices for a small assignment. External AI processing means uploaded text may be retained or processed under provider terms; this project does not promise confidentiality beyond its own access controls. The current scaffold does not claim upload or RAG completion until those services and tests are implemented.

## Verification

At this checkpoint, no dependency installation, provider connectivity check, production build, or test suite has been run. Do not treat the scaffold as submission-ready until `npm run typecheck`, tests, build, and real-service checks are recorded.

## Demo script

Register → upload a synthetic PDF → wait for processing → ask a question → open a citation to verify the page evidence → replace the version → confirm the old version is not retrieved → delete it → confirm the document is unavailable.
