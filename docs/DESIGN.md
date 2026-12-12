# ViralLens UI Design Specification

This document defines the production UI redesign for ViralLens (`web/`). It replaces the current prototype styling while preserving all existing backend endpoints, MongoDB models, RAG retrieval pipeline, and authentication/security boundaries (`server/`).

---

## 1. Current Prototype Critique (Live Audit & Hiring Evaluator Assessment)

Inspected live at `http://localhost:3000` and `http://localhost:3000/workspace` (desktop `1440x900` and mobile `390x844`) alongside `web/app/page.tsx`, `web/app/workspace/page.tsx`, and `web/app/globals.css`.

### Observed Defects in the Current Build

1. **Missing CSS rules cause unstyled native controls:** `web/app/workspace/page.tsx` references `.history`, `.privacy`, `.notice`, `.row-action`, `.chat`, `.answer`, and `.citations`, none of which exist in `web/app/globals.css`. As a result, `Replace`, `Delete`, `Ask`, and recent-question buttons render as unstyled default gray browser buttons, the question input touches the card edges, and answers/citations have no styling.
2. **Broken shell geometry and wasted viewport:** On desktop (`1440x900`), the workspace content column is locked to a ~570px left-aligned strip leaving nearly half the viewport blank, and the sidebar and auth hero backgrounds terminate above the full page height in full-page captures. Dynamic viewport resizing from desktop to `390px` without reload overflows horizontally.
3. **Broken sidebar information hierarchy and dead navigation:** `.aside-note` uses `margin-top: auto`, pushing `Recent questions` _below_ the AI disclosure at the bottom of the sidebar. The `Conversations` navigation link has no `href` or click handler.
4. **Incomplete conversation & session UX despite backend support:**
   - `GET /api/conversations/:id/messages` returns the full message history, yet `workspace/page.tsx` discards earlier turns and renders only the last assistant reply (`[...messages].reverse().find(...)`).
   - `POST /api/auth/logout` and `DELETE /api/conversations/:id` exist on the server, yet the UI provides no sign-out control, no new-conversation reset, and no conversation delete action.
   - `react-dropzone` (`^14.3.8`) is installed in `package.json` but unused.
5. **AI-template visual tells & micro-copy defects:** Oversized `Newsreader` headings (`84px` on `/`, `52px` on `/workspace`) with tight `0.98` line-height, sage-green + floating rounded auth card, `"• Evidence-first answers"` filler, duplicate `"configured AI provider"` developer disclaimers, unpluralized `"1 documents"`, missing `id`/`name`/`autocomplete` attributes on form inputs (flagged by Chrome DevTools), and single-row filename crowding on `390px` mobile.

### Hiring Evaluator Assessment

From a senior product engineering / SaaS design evaluator's standpoint, the current UI would fail evaluation on three grounds:

- **Craft credibility:** Unstyled HTML buttons (`Ask`, `Replace`, `Delete`) next to a styled primary CTA (`Upload PDF`) make the product look broken or half-finished.
- **Core workflow visibility:** A document Q&A product hides the conversation thread, has no visible citation hierarchy, and strands `Ask` at the bottom of a cramped box instead of anchoring the reading and verification experience.
- **Production readiness:** Missing `Sign out`, missing password rules/toggle on registration, missing upload/processing feedback, and raw `window.confirm()` dialogs signal prototype scaffolding rather than a shippable SaaS tool.

---

## 2. Design Direction & Brand Identity

- **Product:** A private PDF evidence workspace for reviewers, researchers, and operators who need fast answers anchored to verifiable page excerpts.
- **Character:** Calm, forensic, exact. Built for sustained reading and verification rather than marketing theater.
- **Visual World:** Archival reading room and optical precision instruments — cool mineral paper surfaces, crisp `1px` structural hairlines, tabular page indices, and deep petrol-teal ink.
- **Anti-patterns avoided:** No purple/blue gradients, no glowing cards or shadows, no oversized serif display headlines, no `"AI-powered"` sparkles or badges, no rounded-card-on-cream SaaS clichés, and no copying Claude, NotebookLM, or Linear logos or palettes.
- **Signature Detail:**
  - **Optical Bracket Mark:** A flat geometric SVG mark — two crisp architectural lens brackets framing a single horizontal evidence line — rendered in `#0F5C6E` and `#11161D` with zero gradients or glow.
  - **Citation Index Anchors:** Monospace page-locator tags (`p. 4`) and left-ruled verbatim excerpt blocks (`2px solid #0F5C6E`) that visually connect every claim to its source page.

---

## 3. Design Tokens

### 3.1 Color System (Light Archival Slate Ramp + Single Accent)

| Token               | Hex / Value | Role & Usage                                                                                                | Contrast Check           |
| :------------------ | :---------- | :---------------------------------------------------------------------------------------------------------- | :----------------------- |
| `--bg-canvas`       | `#F7F8FA`   | App shell backdrop, right sources rail                                                                      | —                        |
| `--bg-rail`         | `#F1F3F6`   | Left history rail, auth context pane, user message fill                                                     | —                        |
| `--bg-surface`      | `#FFFFFF`   | Primary reading/conversation surface, inputs, citation cards                                                | —                        |
| `--bg-subtle`       | `#EAECEF`   | Hover state on rail items, `PDF` file tag background                                                        | —                        |
| `--bg-active`       | `#E4EEF1`   | Active conversation row fill, active tab surface                                                            | —                        |
| `--border-hairline` | `#E2E6EC`   | Structural `1px` dividers (panels, rows, top bar)                                                           | —                        |
| `--border-control`  | `#CFD6E0`   | Input and secondary button resting borders                                                                  | —                        |
| `--border-strong`   | `#9AA5B4`   | Input/button hover border                                                                                   | —                        |
| `--ink-primary`     | `#11161D`   | Headings, body prose, primary labels, button text on light                                                  | `17.3:1` on `#FFFFFF`    |
| `--ink-secondary`   | `#475261`   | Subtitles, citations excerpt prose, secondary button text                                                   | `7.5:1` on `#FFFFFF`     |
| `--ink-muted`       | `#647081`   | Timestamps, counts, placeholders, disclaimers, icons                                                        | `4.8:1` on `#FFFFFF`     |
| `--accent`          | `#0F5C6E`   | Primary actions (`Sign in`, `Create account`, `Ask`, `Upload PDF`), active citation marker, focus ring base | `7.4:1` (`#FFFFFF` text) |
| `--accent-hover`    | `#0B4857`   | Primary button hover                                                                                        | `9.6:1` (`#FFFFFF` text) |
| `--accent-tint`     | `#EAF3F5`   | Focus ring halo (`rgba(15, 92, 110, 0.14)`), selected citation badge                                        | —                        |
| `--status-ready-fg` | `#157347`   | Document `Ready` label & dot                                                                                | `5.6:1` on `#FFFFFF`     |
| `--status-ready-bg` | `#EAF5EF`   | Optional subtle ready dot halo                                                                              | —                        |
| `--status-proc-fg`  | `#9A6700`   | Document `Processing` label & dot                                                                           | `4.6:1` on `#FFFFFF`     |
| `--status-proc-bg`  | `#FEF7E6`   | Processing status banner fill                                                                               | —                        |
| `--status-err-fg`   | `#B42318`   | Error text, destructive `Delete` hover/confirm text                                                         | `6.1:1` on `#FFFFFF`     |
| `--status-err-bg`   | `#FEF3F2`   | Inline error alert fill (`border: 1px solid #FECDCA`)                                                       | —                        |

### 3.2 Typography

Load via `next/font/google` in `web/app/layout.tsx` (replacing `@import url(...)` in `globals.css` so fonts self-host cleanly without render-blocking CSS imports):

- `--font-sans`: `IBM Plex Sans` (weights `400`, `500`, `600`) — UI chrome, forms, chat messages, citation prose.
- `--font-mono`: `IBM Plex Mono` (weights `400`, `500`) — page numbers (`p. 4`), document counts, file status metadata, keyboard hints.

| Role                      | Size / Line-Height | Weight      | Tracking  | Notes                                                         |
| :------------------------ | :----------------- | :---------- | :-------- | :------------------------------------------------------------ |
| Brand wordmark            | `15px` / `1`       | `600`       | `-0.01em` | Wordmark `ViralLens` beside `24x24` SVG mark                  |
| Auth / Page title         | `24px` / `1.25`    | `600`       | `-0.02em` | Sentence case, never oversized                                |
| Section heading           | `15px` / `1.35`    | `600`       | `-0.01em` | Panel and drawer headers                                      |
| Answer prose              | `15px` / `1.65`    | `400`       | `0`       | Max width `68ch`, crisp paragraph spacing `12px`              |
| Body / Nav / Inputs       | `14px` / `1.45`    | `400`–`500` | `0`       | Inputs `14px` (`16px` on mobile `<768px` to prevent iOS zoom) |
| Secondary / Helper        | `13px` / `1.45`    | `400`       | `0`       | Form hints, disclaimers, inline actions                       |
| Meta / Counts / Page tags | `12px` / `1.35`    | `400`–`500` | `0.01em`  | `IBM Plex Mono` with `font-variant-numeric: tabular-nums`     |

**Typography Rules:** Sentence case everywhere (no `ALL-CAPS` tracked eyebrows). No italicized emphasis. No trailing periods on headings, labels, or buttons.

### 3.3 Spacing, Radii, Icons & Motion

- **Grid:** Strict `4px` base scale (`4, 8, 12, 16, 20, 24, 32, 40, 48`).
- **Radii (restrained & nested):**
  - Micro tags / keycaps / `PDF` chip: `4px`
  - Inputs, buttons, nav rows, citation triggers: `8px`
  - Panels, dropzone, alert banners, citation cards: `10px` (outer `10px` with `4px` inner padding -> `6px` inner radius)
  - No `9999px` pill bloat on standard buttons or cards.
- **Icons:** Install `lucide-react` (single icon set across the app): `16px` inside controls/rows, `18px` in header/empty state, `strokeWidth={1.5}`, colored via `--ink-secondary` or `--ink-muted` (never decorative multi-color icons).
- **Depth:** Light theme depth comes from `1px` hairline borders (`--border-hairline`) and subtle surface contrast (`#F1F3F6` vs `#FFFFFF`). Floating menus/drawers only use `0 8px 24px rgba(17, 22, 29, 0.08)`. Zero colored glows.
- **Motion:** Single curve `cubic-bezier(0.22, 1, 0.36, 1)`. `150ms` for color/background/border/opacity transitions (`transition: background-color 150ms, border-color 150ms, color 150ms`); `220ms` for mobile drawer slide (`transform` + `opacity` only). Respect `@media (prefers-reduced-motion: reduce)`. Zero looping pulse/bounce animations.

---

## 4. Screen-by-Screen Specifications

### 4.1 Login & Registration Screens (`/`, `web/app/page.tsx`)

Unifies login and registration into a full-viewport (`min-height: 100dvh`) balanced two-column layout on desktop (`>= 960px`), eliminating the truncated green panel and the floating rounded card in a void.

#### Desktop Layout (`>= 960px`)

```text
+----------------------------------+------------------------------------+
|  #F1F3F6 (46% width, 100dvh)     |  #FFFFFF (54% width, 100dvh)       |
|  [Mark] ViralLens                |                                    |
|                                  |      [ Sign in | Create account ]  |
|  Find the exact page behind      |                                    |
|  every answer.                   |      Sign in to your workspace     |
|  Upload PDFs, ask questions, and |                                    |
|  verify every claim against its  |      Email                         |
|  source excerpt.                 |      [ name@company.com        ]   |
|                                  |                                    |
|  +----------------------------+  |      Password               [Show] |
|  | Q: Annual leave allowance? |  |      [ ••••••••••             ]   |
|  | Employees accrue 20 days   |  |                                    |
|  | per calendar year. [1]     |  |      [        Sign in          ]   |
|  | [1] Policy.pdf · p. 4      |  |                                    |
|  +----------------------------+  |      No account? Create one        |
|                                  |                                    |
|  Private per account · PDFs      |                                    |
+----------------------------------+------------------------------------+
```

- **Left Column (`46%`, `#F1F3F6`, `border-right: 1px solid #E2E6EC`, `padding: 40px 48px`):**
  - Top: Optical bracket mark + `ViralLens` wordmark.
  - Center: `26px` (`600`) headline (`"Find the exact page behind every answer."`), `14px` muted description (`max-width: 42ch`), and a compact static **product preview block** (`#FFFFFF`, `border: 1px solid #E2E6EC`, `border-radius: 10px`, `padding: 16px`) showing a realistic question, one-sentence grounded answer, and an inline `[1] Employee_Policy.pdf · p. 4` citation block.
  - Bottom: Single quiet line (`12px`, `--ink-muted`): `"Scoped to your account. Answers cite uploaded PDFs only."`
- **Right Column (`54%`, `#FFFFFF`, centered flex container `padding: 40px 48px`):**
  - Form block (`width: 100%`, `max-width: 360px`) directly on the `#FFFFFF` surface (no outer card border).
  - **Segmented Mode Switcher** (`role="tablist"` or two-button toggle, `#F1F3F6` track, `padding: 4px`, `border-radius: 8px`, active tab `#FFFFFF` with `1px` border): `Sign in` | `Create account`. Switching tabs clears stale `error` messages and updates `autoComplete` (`current-password` vs `new-password`).
  - **Login Mode:**
    - Title: `Sign in` (`24px`, `600`).
    - Fields: `Email` (`id="auth-email"`, `name="email"`, `type="email"`, `autoComplete="email"`, placeholder `you@company.com`), `Password` (`id="auth-password"`, `name="password"`, `autoComplete="current-password"`).
    - Inline `Show` / `Hide` text toggle button (`type="button"`, `aria-pressed`) inside the password field's right padding.
    - Submit button: `Sign in` (`height: 40px`, full width, `#0F5C6E`, disabled loading state `"Signing in..."`).
    - Below button: `New to ViralLens? Create an account` (`13px`, secondary text + `#0F5C6E` underlined action button with proper spacing).
  - **Registration Mode:**
    - Title: `Create your account` (`24px`, `600`).
    - Subtitle (`13px`, `--ink-secondary`): `"Start a private document workspace."`
    - `Password` field adds `autoComplete="new-password"`, `minLength={10}`, and a persistent helper line (`12px`, `--ink-muted`) directly below the input: `"Use at least 10 characters."` (turns `--status-ready-fg` when `password.length >= 10` during registration).
    - Submit button: `Create account` (`height: 40px`, full width, `#0F5C6E`, loading state `"Creating account..."`).
    - Inline error banner (`role="alert"`, `--status-err-bg` / `--status-err-fg`) renders above the submit button with API errors (`Invalid email or password`, `Account already exists`, network error).

#### Auth Mobile (`<= 959px`)

- Stack vertically on `#FFFFFF`: compact header (`height: 56px`, `padding: 0 20px`, `border-bottom: 1px solid #E2E6EC`) containing `[Mark] ViralLens` and a subtle tagline (`12px`), hiding the desktop preview block so the form starts immediately at `y ≈ 80px` above the fold. Form inputs use `16px` font-size (`44px` height) to avoid iOS zoom and guarantee touch targets.

---

### 4.2 Workspace Shell (`/workspace`, `web/app/workspace/page.tsx`)

Replaces the cramped two-card column with a **full-viewport 3-pane workspace (`height: 100dvh`, `display: grid`, `grid-template-columns: 260px minmax(0, 1fr) 320px`)** on desktop (`>= 1100px`), collapsing the right Sources panel into a toggleable drawer/tab on `768px–1099px` and switching to clean tabs on mobile (`<= 767px`).

```text
+--------------------+---------------------------------------+----------------------+
|  LEFT RAIL (260px) |  CENTER: CONVERSATION (minmax 0..1fr) |  RIGHT RAIL (320px)  |
|  #F1F3F6           |  #FFFFFF                              |  #F7F8FA             |
|--------------------|---------------------------------------|----------------------|
| [Mark] ViralLens   | Top bar (52px):                       | Sources (1 document) |
|                    | Conversation title      1 ready doc   | [+ Upload PDF]       |
| [+ New question ]  |---------------------------------------|----------------------|
|                    |                                       | [Drop PDF or browse] |
| Recent chats       |  [Scrollable message thread]          |                      |
| > Annual leaves... |  User prompt (max 68ch, #F1F3F6)      | [PDF] Policy.pdf     |
|   Parental policy  |  Assistant answer (max 68ch, prose)   |   ● Ready            |
|                    |  Sources: [1 Policy.pdf · p. 4]       |   [Replace] [Delete] |
|                    |    └─ "Employees accrue 20 days..."   |                      |
|                    |                                       |                      |
|--------------------|---------------------------------------|----------------------|
| Private workspace  | [ Ask a question about your docs... ] | Uploaded text is     |
| [Sign out]         | [Enter to send]              [ Ask  ] | processed by Gemini  |
+--------------------+---------------------------------------+----------------------+
```

#### Left Rail (`260px`, `#F1F3F6`, `border-right: 1px solid #E2E6EC`, `display: flex; flex-direction: column`)

1. **Top Brand Row (`height: 52px`, `padding: 0 16px`, `border-bottom: 1px solid #E2E6EC`):** `[Mark] ViralLens`.
2. **Primary Rail Action (`padding: 12px`):** Full-width `New conversation` button (`height: 36px`, `#FFFFFF` fill, `1px solid #CFD6E0`, `Plus` icon `16px`). Resets `conversationId` to `''` and clears active messages so the user can start a fresh thread cleanly.
3. **Conversation History (`flex: 1; overflow-y: auto; padding: 8px 12px`):**
   - Section label (`12px`, `500`, `--ink-muted`, `padding: 8px 8px 4px`): `Conversations`.
   - When empty: `13px` muted helper `"No conversations yet."`
   - Each conversation row (`height: 34px`, `border-radius: 8px`, `padding: 0 8px`, `gap: 8px`):
     - Clicking the row loads **all messages** from `GET /api/conversations/:id/messages` (fixing the current bug that only shows the last message).
     - Active row: `--bg-active` (`#E4EEF1`), `--ink-primary`, `font-weight: 500`.
     - Title truncated with `text-overflow: ellipsis; white-space: nowrap; overflow: hidden`.
     - Subtle `Trash2` icon button (`24x24`, visible on row hover/focus-within and always visible on touch devices) calls `DELETE /api/conversations/:id` with inline confirm or immediate removal when confirmed, clearing the thread if the active conversation was deleted.
4. **Rail Footer (`padding: 12px 16px`, `border-top: 1px solid #E2E6EC`):**
   - Single-row **`Sign out`** button (`width: 100%`, `height: 34px`, `LogOut` icon `16px`, left-aligned secondary style) calling `POST /api/auth/logout` and navigating to `/`.

#### Center Pane: Conversation Experience (`#FFFFFF`, `display: flex; flex-direction: column; min-width: 0`)

1. **Top Header (`height: 52px`, `padding: 0 24px`, `border-bottom: 1px solid #E2E6EC`, `display: flex; align-items: center; justify-content: space-between`):**
   - Left: Active conversation title (or `"New conversation"`), `15px`, `600`, truncated cleanly.
   - Right: Quiet monospace readiness indicator (`"1 ready document"` / `"0 ready documents"` — properly singular/plural, never `"1 documents"`), plus on `< 1100px` viewports a `Sources` drawer/tab toggle button.
2. **Empty Workspace State (0 documents in library):**
   - Centered vertically in the thread area (`max-width: 480px`, `padding: 32px 24px`):
   - `FileText` icon (`20px`) inside a `40x40` `#F1F3F6` square (`border-radius: 10px`, `border: 1px solid #E2E6EC`).
   - Heading (`18px`, `600`): `"Upload a PDF to start asking questions"`.
   - Body (`14px`, `--ink-secondary`): `"Your files stay scoped to your account, and every answer cites the exact page that supports it."`
   - Interactive Dropzone (`react-dropzone`, dashed `1px solid #CFD6E0`, `border-radius: 10px`, `padding: 24px`, hover/drag-active `#EAF3F5` + `#0F5C6E` border): `"Drop a PDF here, or choose a file"` + `"PDF up to 20 MB"` (`12px`, `--ink-muted`) + `#0F5C6E` `"Upload PDF"` button.
   - Single quiet processing disclosure (`12px`, `--ink-muted`): `"Uploaded text is sent to the configured AI provider for indexing and answers."`
3. **Ready-to-Ask State (`>= 1` document, 0 messages in current thread):**
   - Centered vertically (`max-width: 560px`):
   - Heading (`18px`, `600`): `"Ask across your documents"`.
   - Subcopy (`14px`, `--ink-secondary`): `"Questions search all ready PDFs in your library (${readyCount} ready)."`
   - If documents are still `processing` (`readyCount === 0` while `docs.length > 0`), show a calm inline status note (`--status-proc-bg`, `--status-proc-fg`): `"Indexing your uploaded PDF. Asking unlocks as soon as status turns Ready."`
4. **Active Conversation Thread (`flex: 1; overflow-y: auto; padding: 24px`):**
   - Inner reading column (`max-width: 68ch; margin: 0 auto; display: flex; flex-direction: column; gap: 24px`).
   - **User Message:** Right-aligned or subtly indented `#F1F3F6` block (`padding: 12px 16px`, `border-radius: 10px`, `max-width: 85%`, `align-self: flex-end`, `14px`, `--ink-primary`).
   - **Assistant Message:** Left-aligned editorial block (`width: 100%`, unboxed on `#FFFFFF`):
     - Answer prose (`15px`, `line-height: 1.65`, `--ink-primary`, `white-space: pre-wrap`).
     - **Loading state (while `POST /api/chat` is in flight):** Append optimistic user message immediately, followed by an assistant pending row showing `"Searching document evidence..."` (`13px`, `--ink-muted`, subtle 3-bar or static spinner icon).
     - **Elegant Source Citations (when `citations.length > 0`):**
       - Section header (`12px`, `500`, `--ink-muted`, `margin-top: 12px`): `"Sources (${citations.length})"`.
       - Horizontal wrapping row of compact citation cards/toggles (`gap: 8px`): each item shows an index `[1]` in `#0F5C6E` monospace, `documentName`, and `p. ${page}` (`IBM Plex Mono`).
       - Clicking a citation toggles its expanded excerpt panel (`aria-expanded`, `border-left: 2px solid #0F5C6E`, `background: #F7F8FA`, `padding: 10px 14px`, `border-radius: 0 8px 8px 0`) displaying `"Page ${c.page} · ${c.documentName}"` and the verbatim `c.excerpt` (`13px`, `--ink-secondary`, `line-height: 1.55`).
       - **First citation expanded by default** on the latest assistant message (or user-toggleable on all messages) so evidence is immediately verifiable without extra clicks.
5. **Sticky Bottom Composer (`padding: 12px 24px 20px`, `border-top: 1px solid #E2E6EC`, `#FFFFFF`):**
   - Centered container (`max-width: 68ch; margin: 0 auto`).
   - Unified composer box (`border: 1px solid #CFD6E0`, `border-radius: 10px`, `padding: 10px 12px`, `#FFFFFF`, focus-within `border-color: #0F5C6E; box-shadow: 0 0 0 3px rgba(15, 92, 110, 0.14)`).
   - Multi-line `<textarea>` (`id="chat-question"`, `name="question"`, `aria-label="Question"`, `rows={1}` auto-expanding up to `140px`, placeholder `"Ask a question about your ready documents"`). `Enter` submits (unless `Shift+Enter`), `disabled` when `busy` or `readyCount === 0`.
   - Bottom row inside composer: left helper (`12px`, `--ink-muted`: `"Enter to send · Shift+Enter for new line"`), right primary `#0F5C6E` submit button (`Ask`, `height: 32px`, `padding: 0 14px`, `border-radius: 6px`, `ArrowUp` or `Send` icon `14px`, disabled `#CFD6E0`).

#### Right Rail: Document Library (`320px`, `#F7F8FA`, `border-left: 1px solid #E2E6EC`, `display: flex; flex-direction: column`)

1. **Header (`height: 52px`, `padding: 0 16px`, `border-bottom: 1px solid #E2E6EC`, `display: flex; align-items: center; justify-content: space-between`):**
   - Title: `Library` + subtle mono count (`"1 file"` / `"3 files"`, never `"1 documents"`).
   - Action: Compact secondary/primary `Upload PDF` button (`height: 30px`, `padding: 0 10px`, `#0F5C6E` text `#FFFFFF`, `Upload` icon `14px`).
2. **Inline Notice / Dropzone Area (`padding: 12px 16px 0`):**
   - Compact drop target (`react-dropzone`, `padding: 12px`, `border: 1px dashed #CFD6E0`, `border-radius: 8px`, `12px` `--ink-muted`: `"Drop PDF here to upload"`).
   - Status / Error notice (`role="status"`): styled alert bar (`padding: 8px 12px`, `border-radius: 8px`, `13px`) using semantic green/amber/red tokens, with a close `X` button.
3. **Document List (`flex: 1; overflow-y: auto; padding: 8px 16px`):**
   - Clean `1px`-divided list rows (`padding: 12px 0`, `border-bottom: 1px solid #E2E6EC` — no nested cards inside cards).
   - **Row Structure (2 clean sub-rows so long filenames never crowd buttons):**
     - Top sub-row: `[PDF]` mono chip (`11px`, `#EAECEF`, `border-radius: 4px`, `padding: 2px 6px`) + Document `title` (`13px`, `500`, `--ink-primary`, single-line ellipsis with `title` attribute).
     - Bottom sub-row (`display: flex; align-items: center; justify-content: space-between; margin-top: 6px`):
       - Left status: `6px` dot + label (`Ready`, `Processing`, or `Failed` — title-cased, crisp contrast). While any document has `status === 'processing'`, the client polls `GET /api/documents` every `3000ms` (stopping automatically when none are processing or on unmount).
       - Right actions: Clean `Replace` text/ghost button (`height: 26px`, `padding: 0 8px`, `font-size: 12px`, `border-radius: 6px`) and `Delete` button (`--ink-muted`, hover `--status-err-fg` on `--status-err-bg`).
       - **Inline Delete Confirmation (replaces browser `confirm()`):** Clicking `Delete` toggles the row's action area to `"Delete?"` + `[Confirm]` (`#B42318` text `#FFFFFF`) + `[Cancel]`.
4. **Right Rail Footer (`padding: 12px 16px`, `border-top: 1px solid #E2E6EC`):**
   - Single concise notice (`12px`, `--ink-muted`, `line-height: 1.45`): `"PDFs are processed by the configured AI provider. Answers cite ready documents only."` (Removes duplicate notice from left sidebar.)

---

### 4.3 Responsive Breakpoints & Mobile Layout (`<= 767px` and `768px–1099px`)

1. **Tablet (`768px–1099px`):**
   - 2-column layout (`240px` Left Rail + `1fr` Center Pane).
   - Right Sources panel becomes a slide-over right drawer (`width: 340px`, backdrop `rgba(17, 22, 29, 0.25)`, `Escape` and close button) triggered from `"Sources (N)"` in the top bar.
2. **Mobile (`<= 767px`):**
   - Full-height single-column layout (`height: 100dvh`, `overflow: hidden` shell with internal scrolling so composer stays anchored and zero horizontal overflow occurs even on live resize).
   - **Mobile Top Bar (`52px`, `padding: 0 12px`, `border-bottom: 1px solid #E2E6EC`):**
     - Left: `Menu` icon button (`40x40` touch target, opens Left History + `Sign out` slide-over drawer) + `[Mark] ViralLens`.
     - Right: Segmented switcher (`Chat` | `Library (N)`), `height: 32px`, keeping mobile header compact with zero vertical void.
   - **Chat View (default when active):** Full-height message list (`padding: 16px`) + sticky bottom composer (`padding: 10px 12px`, `16px` textarea font-size, `40px` `Ask` button).
   - **Library View:** Full-width document upload button (`44px` height), dropzone, and clean 2-line document rows (`title` full width on line 1; `status` + `Replace` + `Delete` buttons `32px` touch-friendly on line 2, guaranteeing zero horizontal crowding at `390px`).

---

## 5. Component Behavior & Interaction States Checklist

Every interactive element must implement explicit resting, hover, active (`transform: scale(0.98)` on buttons only), focus-visible (`outline: 2px solid #0F5C6E; outline-offset: 2px` or `0 0 0 3px rgba(15, 92, 110, 0.14)`), and disabled (`opacity: 0.5; cursor: not-allowed`) states:

- **Auth inputs & forms:** Explicit `id`, `name`, `autoComplete`, inline password visibility toggle, `minLength={10}` guidance in registration mode, `aria-live="polite"` error banner.
- **Session handling:** If `GET /api/documents` or `GET /api/conversations` returns `401`, redirect cleanly to `/` instead of rendering an empty authenticated shell silently. Add `Sign out` calling `POST /api/auth/logout`.
- **Upload & Replace:** Disable upload/replace triggers while a file upload is in flight, show `"Uploading..."` feedback, validate `.pdf` / `20 MB` client-side before `POST`, and poll `GET /api/documents` while any document is `processing`.
- **Conversation switching & deletion:** `New conversation` clears thread & `conversationId`. Selecting a history item highlights it immediately and loads all turns from `GET /api/conversations/:id/messages`. Deleting a conversation removes it via `DELETE /api/conversations/:id`.
- **Composer & Citations:** `Enter` sends, `Shift+Enter` inserts newline. Citations render as compact inline clickable `[n]` badges with accessible `role="dialog"` popovers on click (`Escape` or outside click dismissible), keeping source excerpts hidden until inspected.

---

## 6. Final Production Implementation Notes (2026-12-12)

The final UI polish preserves the optical-bracket identity and restrained single-accent grammar while refining surface tokens and workflows:

- **Theme System (`web/app/theme.tsx`, `web/app/layout.tsx`, `web/app/globals.css`):** Light (`#f7f6f2` warm-stone canvas, `#efeee9` rail, `#ffffff` surface, `#0f5c6e` accent), Dark (`#161719` canvas, `#1c1d20` rail, `#212327` charcoal surface, `#3d95a8` accent), and System (`prefers-color-scheme`) modes persisted in `localStorage` (`vl_theme`) with a synchronous `<head>` init script preventing FOUC or hydration mismatch.
- **Collapsible 3-Pane Shell & Overflow Safety:** Independent scrollbars for history, chat thread (with scroll-to-bottom control), and document library; both sidebars collapse cleanly on desktop (`1440px` expands main reading pane), tablet (`768px`) converts Library into a slide-over drawer, and mobile (`390px` / `320px`) uses stacked navigation with `min-height: 46px` on the composer textarea under `480px` so wrapped placeholders never clip.
- **Chat Thread & Markdown UX:** Removed `"You"` / `"ViralLens"` message headers; added empty-thread suggested questions (hidden when no ready PDFs), generating indicator, message copy, inline question edit + answer regenerate (`truncateFrom`), conversation search + inline rename, safe zero-HTML Markdown rendering (headings, lists, tables, blockquotes, inline/fenced code, safe links, clustered inline citations), auto-resizing textarea, `ArrowUp` send control, `Paperclip` attachment button, and explicit Gemini / Groq provider selection with consent-based 429 fallback.
- **Visual Critique & Regression Verification:** Inspected with `gravitas-visual-critic` + Unslop at `1440x900`, `768x900`, `390x844`, and `320x568` (Light & Dark modes) with zero console errors and zero horizontal overflow (`scrollWidth <= innerWidth`).
