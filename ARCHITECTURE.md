# Architecture

ViralLens is a small two-process TypeScript application: a Next.js App Router client and an Express REST API. MongoDB Atlas stores users, document metadata, immutable processing versions, bounded chunks with embeddings, and user-scoped conversation messages.

Every resource query includes the authenticated user id. A document becomes searchable only when its version is `active`; replacement is processed as `processing`, then activated atomically and old chunks are retired. Vector search must filter by `userId`, `documentId`, and the active `versionId`, then revalidate ownership before generation.

The intended ingestion path is: signature/size validation → page-aware PDF extraction → overlapping chunks → Gemini embeddings → chunk persistence → activation. Generation receives only retrieved evidence and must cite existing chunk/page records; insufficient evidence returns an explicit not-found answer.

Security boundaries include HttpOnly SameSite cookies, Helmet, CORS allowlisting, rate limits, bcrypt password hashes, Zod validation, safe error messages, and no provider fallback unless explicitly configured. Provider retention and Atlas backups remain external privacy limitations.
