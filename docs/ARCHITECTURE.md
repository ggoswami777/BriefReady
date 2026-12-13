# Architecture

## Components

- **`packages/schema` (`@briefready/schema`):** Shared TypeScript types, Zod schemas (`ItemSchema`, `BucketSchema`, `ProvenanceSchema`), the 10 `STANDARD_DECISIONS`, deterministic question templates (`QUESTION_TEMPLATES`, `buildOpenQuestions`), `renderItemValue` (`To be confirmed` for null), and `formatWorkspaceExport` (`text`, `markdown`, `whatsapp`).
- **`apps/api` (`api`):** Express 5 HTTP API, PostgreSQL repository (`pg` connection pool), SQL migrations (`001_init.sql`–`003_versioned_snapshots.sql`), Groq extraction client (`GroqExtractionClient`), extraction guardrail/repair loop (`analyzeRawText`), exact quote verifier (`verifySourceQuote`), SHA-256 token helpers, and in-memory IP rate limiters.
- **`apps/web` (`web`):** React 19 + Vite + React Router DOM SPA with three routes (`/` home & workspace creation, `/w/:id` freelancer workspace, `/clarify/:slug` client clarification form) and an optional `localStorage` mock mode (`VITE_USE_MOCK_API`).
- **PostgreSQL:** Stores workspaces, items, questions, client responses, audit events, immutable snapshots, and migration history.

## Request Flows

### 1. Analyze (`POST /api/workspaces/:id/analyze`)

1. `workspaceAnalysisLimiter` enforces up to 10 requests/minute per IP.
2. Route validates workspace UUID and `x-edit-token` against `edit_token_hash` via `timingSafeEqual`.
3. `analyzeRawText(rawText, extractionClient)` runs extraction + verification (see Guardrail Pipeline below).
4. `replaceWorkspaceSourceTextItems` runs inside a single PostgreSQL transaction:
   - Locks the `workspaces` row (`FOR UPDATE`).
   - Updates `workspaces.degraded_mode` and `updated_at`.
   - Replaces `source_text`-provenance items (preserving `client_form` and `freelancer` items).
   - Syncs `questions` for unresolved items (`bucket !== "confirmed"`).
   - Appends an `audit_events` row (`analysis_completed` / `analysis_degraded`).
   - Appends an immutable `snapshots` row (`stage: "ai_audit"`, `label: "Initial AI audit"`).

### 2. Client Clarification Form (`GET` / `POST /api/clarify/:slug`)

1. `GET /api/clarify/:slug` looks up the workspace by `client_slug` and returns only unresolved `questions` (`itemId`, `category`, `label`, `question`, `priority`, `optionGuide`). It never returns `rawText`, `auditEvents`, `editToken`, or source quotes.
2. `POST /api/clarify/:slug` validates 1–10 answers against `clientClarifySubmissionSchema`:
   - Inside a single transaction, locks the `workspaces` row (`FOR UPDATE`).
   - Rejects already-resolved items with `409 Conflict`.
   - If `value` is `"Not sure yet"` (case-insensitive), keeps the item unresolved without changing its bucket, value, provenance, quote, or version.
   - Otherwise, promotes the item to `bucket: "confirmed"`, `provenance: "client_form"`, clears `quote`/`quoteStart`/`quoteEnd`, increments `version`, marks the question `resolved = TRUE`, records `client_responses` and `audit_events`, and writes a `snapshots` row (`stage: "client_form"`).

## Guardrail Pipeline (`analyzeRawText`)

```text
rawText
  │
  ▼
GroqExtractionClient.extract()  [or fallbackExtract() if no API key]
  │  (Structured JSON Schema via Zod v4 + Prompt v2)
  ▼
validateAndGuardCandidates()
  ├─ ItemSchema.safeParse + provenance === "source_text" + no duplicate categories
  ├─ Fill any missing categories from STANDARD_DECISIONS
  ├─ forceVagueConfirmedItemsToUnclear()  (e.g. "modern", "quickly", "ASAP", "simple", bare "15 tareekh")
  └─ verifySourceQuote()  (normalized contiguous substring match -> exact character offsets)
        │
        ├─ Any validation or quote failure & attempt <= MAX_REPAIR_RETRIES (2)
        │     └─ Retry with RepairContext (exact issue paths + previousResponse)
        │
        └─ Exhausted retries or LLM failure
              └─ degradedResult() -> all 10 items missing + degraded=true, degradedMode=true
```

## Data Model

- **`workspaces`:** `id`, `name`, `raw_text`, `edit_token_hash`, `client_slug` (unique), `degraded_mode`, `created_at`, `updated_at`.
- **`workspace_items`:** `id`, `workspace_id` (FK, cascade), `category`, `label`, `bucket` (`confirmed` | `unclear` | `missing`), `value`, `quote`, `quote_start`, `quote_end`, `provenance` (`source_text` | `client_form` | `freelancer`), `degraded`, `version`, `updated_at`. Unique `(workspace_id, category)`.
- **`questions`:** `id`, `workspace_id`, `item_id`, `question_text`, `priority`, `resolved`, `option_guide` (`JSONB`), `created_at`.
- **`client_responses`:** `id`, `workspace_id`, `item_id`, `answer`, `submitted_at`.
- **`audit_events`:** `id`, `workspace_id`, `item_id`, `actor` (`system` | `freelancer` | `client`), `action`, `before_state`, `after_state`, `created_at`.
- **`snapshots`:** `id`, `workspace_id` (FK, cascade), `version_no`, `stage` (`ai_audit` | `client_form` | `freelancer_edit`), `label`, `data` (`JSONB` with `workspaceName`, `items`, `bucketCounts`, `rawTextSha256`), `created_at`. Unique `(workspace_id, version_no)` and `BEFORE UPDATE` trigger `snapshots_reject_updates` raising `snapshots are immutable`.
- **`schema_migrations`:** Tracks applied SQL migration filenames.

## Architectural Decisions

| Decision | Alternative considered | Why |
| :--- | :--- | :--- |
| Capability links (`editToken` + `clientSlug`) | User accounts and session login | Zero-friction freelancer and client access without password management or login UI. |
| Separate `editToken` (SHA-256 hashed) and `clientSlug` | Single shared workspace ID or token | Prevents clients with `/clarify/:slug` from reading raw messages, audit history, or mutating freelancer fields. |
| Optimistic locking via `expectedVersion` on item PATCH | Last-write-wins overwrites | Prevents silent overwrites across concurrent tabs and returns `409` with a reload prompt. |
| Deterministic `verifySourceQuote` + repair loop (max 2 retries) | Trusting LLM quotes/offsets directly | Eliminates ungrounded quotes; failed quotes are repaired or degraded instead of shown as verified facts. |
| Shared `@briefready/schema` package (`formatWorkspaceExport`, Zod schemas) | Duplicating types and formatters in `api` and `web` | Keeps validation and `text`/`markdown`/`whatsapp` export output byte-identical across API and web. |
| Append-only `snapshots` with `FOR UPDATE` workspace lock + DB trigger | Mutable snapshot rows or diff-only logs | Guarantees monotonic `version_no` under concurrency and enforces immutability at the database layer. |
| In-memory IP rate limiting (`rateLimit.ts`) | Redis-backed distributed rate limiter | Keeps deployment single-service with no external cache dependency. |
