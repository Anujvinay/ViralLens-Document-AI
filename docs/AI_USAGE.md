# AI usage record

This file records implementation assistance used during development. Coding assistants scaffolded the repository, reviewed security boundaries, and implemented the UI, theme system, Markdown/citation UX, Groq integration, and RAG workflow. Automated integration tests sent only synthetic non-sensitive PDF text and test prompts to the configured providers; no credentials or private user documents were printed or committed.

## Verification & quota notes

Early synthetic tests verified Gemini embeddings and grounded citations. Subsequent live checks hit Gemini generation `HTTP 429` quota limits, which is reported honestly rather than masked; the app surfaces clear quota errors and supports explicit provider selection or one-click consent-based Groq fallback while keeping Gemini `3072`-dim embeddings consistent. Groq (`qwen/qwen3.8-27b`) powered end-to-end RAG isolation, replacement, deletion, and prompt-injection regression runs.

## Independent detection and correction

1. **Docker `NEXT_PUBLIC_API_URL` build-time mismatch:** The initial Docker setup defined `NEXT_PUBLIC_API_URL` only as a runtime container variable, leaving Next.js client bundles hardcoded to fallback port `4000` while the API ran on `5000`. Antigravity + Gravitas detected this in browser/container inspection, aligned Docker build args, defaults, and docs to `5000`, and rebuilt both images.
2. **Audit defects & Mongoose transaction error:** An independent audit uncovered mobile header overflow, orphan conversations after failed AI calls, upload validation `500`s, and replacement clearing selected-document scope. While fixing failed-turn atomicity, an omitted `ordered: true` in Mongoose's `insertMany` threw `MongooseError` under real Docker RAG tests; a dedicated `transaction-smoke.mjs` test reproduced and verified the fix, alongside bundling local IBM Plex WOFF2 fonts to eliminate Docker `next build` Google Fonts network failures.
3. **Final UI & regression findings:** Playwright and `gravitas-visual-critic` caught a `getByLabel('Question')` substring ambiguity in E2E scripts (resolved with `getByRole('textbox', { name: 'Question' })`) and a `320px` composer placeholder wrap clip (resolved via `min-height: 46px` under `480px`), both verified after rebuild.
