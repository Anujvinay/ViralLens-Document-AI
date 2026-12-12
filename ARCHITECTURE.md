# Architecture

ViralLens is a small two-process TypeScript application: a Next.js App Router client and an Express REST API. MongoDB Atlas stores users, document metadata, immutable processing versions, bounded chunks with embeddings, and user-scoped conversation messages.

Every resource query includes the authenticated user id. A document becomes searchable when it has an active version, including while a replacement is processing. Activation updates the current version atomically and then removes retired chunks. Vector search filters by `userId`, active `versionId`, and chunk status, then revalidates document ownership and current version before generation.

Each conversation stores a bounded list of selected document IDs. The chat endpoint validates their ownership and readiness on every request, resolves current active version IDs, and filters vector search by those versions. It rechecks versions before saving an answer. Previous turns provide reference context but cannot expand the document scope.

The intended ingestion path is: signature/size validation → page-aware PDF extraction → overlapping chunks → Gemini embeddings → chunk persistence → activation. Generation receives only retrieved evidence and must cite existing chunk/page records; insufficient evidence returns an explicit not-found answer.

Security boundaries include HttpOnly SameSite cookies, Helmet, CORS allowlisting, rate limits, bcrypt password hashes, Zod validation, safe error messages, and no provider fallback unless explicitly configured. Provider retention and Atlas backups remain external privacy limitations.
