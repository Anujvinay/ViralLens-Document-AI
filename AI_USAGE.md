# AI usage record

This file records implementation assistance used during development. The coding assistant was used to scaffold the repository, review security boundaries, and draft the initial UI. No external document content or secrets were supplied to an AI provider during this work.

No provider verification or generated application answer is claimed here. Update this file with actual Gemini prompts, model responses, failures, and corrections when provider integration is implemented and tested.

## Independent detection and correction

The initial Docker configuration set `NEXT_PUBLIC_API_URL` only as a runtime web-container environment variable. Because Next.js inlines public environment variables during `next build`, the served bundle retained its fallback `http://localhost:4000` while the API listened on port 5000. Antigravity + Gravitas independently detected this by inspecting the compiled deployment behavior. The correction declares the value as a Docker build argument and build-stage environment variable, passes it through Compose, and aligns all fallbacks and documentation to port 5000.
