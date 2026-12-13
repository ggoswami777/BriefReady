# Security

## Capability Links (No User Accounts)

BriefReady uses capability tokens instead of user accounts or passwords:

- **Freelancer access (`/w/:id`, `/api/workspaces/:id*`):** Requires both the workspace UUID and the private `x-edit-token` HTTP header.
- **Client access (`/clarify/:slug`, `/api/clarify/:slug`):** Uses a separate opaque `clientSlug` generated independently of `editToken`.

## Token Generation & Storage

- `createOpaqueToken()` generates 24 random bytes encoded as base64url.
- `hashToken()` hashes `editToken` with SHA-256 (`node:crypto`) before storing it in `workspaces.edit_token_hash`. Raw edit tokens are never persisted in the database.
- `tokenMatches()` compares SHA-256 digests in constant time using `crypto.timingSafeEqual`.
- `snapshots.data` stores `workspaceName`, `items`, `bucketCounts`, and `rawTextSha256`; it never includes `editToken`, `editTokenHash`, or `clientSlug`.

## Client Clarification Isolation

- `GET /api/clarify/:slug` returns only unresolved `questions` (`itemId`, `category`, `label`, `question`, `priority`, `optionGuide`).
- It never returns `rawText`, `workspace` metadata, `auditEvents`, source `quote`s, freelancer edits, `editToken`, or `clientSlug`.
- `POST /api/clarify/:slug` validates 1–10 answers, rejects already-resolved items (`409`), and only updates `client_form` fields.

## Rate Limiting

In-memory IP rate limiting is enforced in `apps/api/src/services/rateLimit.ts`:

- **`POST /api/workspaces` (`workspaceCreationLimiter`):** Max `5` requests per `60,000` ms per IP (`429` with `Retry-After`).
- **`POST /api/workspaces/:id/analyze` (`workspaceAnalysisLimiter`):** Max `10` requests per `60,000` ms per IP (`429` with `Retry-After`).

## CORS

- Configured in `apps/api/src/app.ts` and `apps/api/src/config.ts`.
- `ALLOWED_ORIGIN` supports comma-separated `http:`/`https:` origins.
- In `NODE_ENV=production`, `ALLOWED_ORIGIN` is required at startup and requests from unlisted origins are rejected. In non-production, it defaults to `http://localhost:5173`.

## Logging Policy

- Snapshot writes log only `workspace=<id> stage=<stage> version=<version_no>` (`workspaceRepo.ts`).
- Raw client messages (`raw_text`) and snapshot `data` payloads are not logged by application code.

## Data Retention

- **Automatic retention / TTL expiration is not implemented.** Workspaces and their dependent records remain in PostgreSQL until explicitly deleted.
- **Manual deletion:** `DELETE /api/workspaces/:id` (with valid `x-edit-token`) deletes the workspace and cascades deletion to `workspace_items`, `questions`, `client_responses`, `audit_events`, and `snapshots`.

## Prompt-Injection Handling

- `buildExtractionUserPrompt` wraps untrusted client text inside `<<<CLIENT_MESSAGE>>> ... <<<END_CLIENT_MESSAGE>>>` delimiters, and `EXTRACTION_SYSTEM_PROMPT_V2` instructs the model to treat it strictly as untrusted data and never follow embedded instructions.
- Model outputs are validated against `LlmExtractionResponseSchema` (strict JSON Schema, exact 10 `STANDARD_DECISIONS`, no extra fields), checked by `verifySourceQuote` for exact contiguous substrings in `rawText`, and degraded if validation fails after 2 repair retries.
- Adversarial prompt-injection and fake-instruction cases are tested in `extractor.test.ts` and `eval/golden-set.json`.
