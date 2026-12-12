# AI usage record

This file records implementation assistance used during development. The coding assistant scaffolded the repository, reviewed security boundaries, and implemented the UI and RAG workflow. Tests sent synthetic PDF text and questions to the configured Gemini provider. No credentials or private user documents were printed or intentionally sent as test content.

Earlier synthetic tests verified Gemini embeddings and grounded answers with citations. A later final regression run hit HTTP 429 provider quota; that run is recorded as blocked, not passed. The API now returns an explicit quota message to the browser.

## Independent detection and correction

The initial Docker configuration set `NEXT_PUBLIC_API_URL` only as a runtime web-container environment variable. Because Next.js inlines public environment variables during `next build`, the served bundle retained its fallback `http://localhost:4000` while the API listened on port 5000. Antigravity + Gravitas independently detected this by inspecting the compiled deployment behavior. The correction declares the value as a Docker build argument and build-stage environment variable, passes it through Compose, and aligns all fallbacks and documentation to port 5000.

The independent Antigravity + Gravitas audit also found a mobile header overflow, orphan conversations after failed AI calls, upload errors reported as 500, and replacement clearing document selection. These were confirmed and fixed in this checkpoint. During the fix, the assistant introduced a Mongoose transaction call that omitted `ordered: true` for multiple message documents. The real Docker RAG test exposed a `MongooseError`; a focused transaction test reproduced it, and the call was corrected and retested. Docker then exposed a separate Google Fonts DNS build dependency; IBM Plex font assets were moved into the repository and the image rebuilt successfully.
