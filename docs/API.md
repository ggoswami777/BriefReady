# BriefReady API contract

Base URL: `/api`

## Authentication

Freelancer-only endpoints require:

```http
x-edit-token: <workspace edit token>
```

## Core shapes

```ts
type Workspace = {
  id: string;
  name: string;
  rawText: string;
  degradedMode: boolean;
  createdAt: string;
  updatedAt: string;
};

type Item = {
  id: string;
  category: DecisionCategory;
  label: string;
  bucket: "confirmed" | "unclear" | "missing";
  value: string | null;
  quote: string | null;
  quoteStart: number | null;
  quoteEnd: number | null;
  provenance: "source_text" | "client_form" | "freelancer";
  degraded: boolean;
  version: number;
};
```

## Endpoints

### `POST /api/workspaces`

Creates a workspace and runs extraction, quote validation, repair/degradation,
and deterministic question generation. Creation is rate limited.

Request body:

```json
{
  "name": "Shoe store website",
  "rawText": "Hi, I need an e-commerce website..."
}
```

Responses:

- `201`: workspace details, 10 items, deterministic `questions`, `guardrailLog`,
  `editToken`, and `clientSlug`
- `400`: invalid or blank `rawText`
- `429`: rate limit exceeded

### `POST /api/workspaces/:id/analyze`

Runs extraction, quote validation, repair, degradation, coverage fill, and deterministic question generation.
Requires `x-edit-token`.

Responses:

- `200`: `{ "workspace": Workspace, "items": Item[], "questions": Question[], "guardrailLog": GuardrailLog }`
- `401`: missing or invalid edit token
- `404`: workspace does not exist
- `409`: analysis already in progress
- `429`: analysis rate limit exceeded

### `PATCH /api/workspaces/:id`

Renames a workspace. Requires `x-edit-token`.

Request body:

```json
{ "name": "Shoe store website" }
```

The name must contain 1–120 characters.

### `GET /api/workspaces/:id`

Gets the full freelancer workspace, latest stored guardrail run, and open
questions.
Requires `x-edit-token`.

Responses:

- `200`: `{ "workspace": Workspace, "items": Item[], "questions": Question[], "auditEvents": AuditEvent[] }`
- `401`: missing or invalid edit token
- `404`: workspace does not exist

### `PATCH /api/workspaces/:id/items/:itemId`

Edits one item with optimistic locking.
Requires `x-edit-token`.

Request body:

```json
{
  "bucket": "confirmed",
  "value": "INR 40,000 to 50,000",
  "expectedVersion": 1
}
```

Responses:

- `200`: `{ "item": Item }`
- `400`: invalid item state
- `401`: missing or invalid edit token
- `404`: workspace or item does not exist
- `409`: `expectedVersion` does not match the current version

Freelancer edits have `provenance: "freelancer"` and no source quote.

### `GET /api/workspaces/:id/export?format=text|markdown|whatsapp`

Exports the workspace using the formatter in `@briefready/schema`, which is
also used by the web export modal. Requires `x-edit-token`.

- `text`: plain text brief
- `markdown`: Notion-compatible Markdown brief and checklist
- `whatsapp`: WhatsApp-ready client summary

Every null value renders as `To be confirmed`.

Responses:

- `200`: `text/plain; charset=utf-8`
- `400`: unsupported format
- `401`: missing or invalid edit token
- `404`: workspace does not exist

### `PATCH /api/workspaces/:id`

Renames a freelancer workspace. Requires `x-edit-token`.

Request body:

```json
{
  "name": "Shoe store website"
}
```

Responses:

- `200`: `{ "workspace": Workspace }`
- `400`: invalid workspace name
- `401`: missing or invalid edit token
- `404`: workspace does not exist

### `DELETE /api/workspaces/:id`

Deletes a workspace and all dependent records. Requires `x-edit-token`.

Responses:

- `204`: workspace deleted
- `401`: missing or invalid edit token
- `404`: workspace does not exist

### `GET /api/workspaces/:id/snapshots`

Lists immutable versioned snapshot summaries for a workspace in ascending `versionNo` order. Requires `x-edit-token`.

Responses:

- `200`: `{ "snapshots": [{ "id": "uuid", "workspaceId": "uuid", "versionNo": 1, "stage": "ai_audit" | "client_form" | "freelancer_edit", "label": "Initial AI audit", "bucketCounts": { "confirmed": 0, "unclear": 0, "missing": 10 }, "createdAt": "iso-timestamp" }] }`
- `401`: missing or invalid edit token
- `404`: workspace does not exist

Workspaces are automatically deleted 30 days after creation. They can also be
deleted immediately from the workspace page.

### `GET /api/workspaces/:id/export?format=text|markdown|whatsapp`

Exports the workspace as plain text, Notion Markdown, or WhatsApp-ready text.
Every null item value renders as `To be confirmed`. The response is
`text/plain`; requires `x-edit-token`.

### `GET /api/clarify/:slug`

Returns the workspace name and deterministic unresolved questions with neutral
option guides only. The response omits source quotes/text, audit notes, and edit
tokens.

Returns only unresolved questions and their neutral option guides for a client clarification link.

It never returns source text, workspace metadata, audit events, source quotes, freelancer notes, edit tokens, or client slug metadata.

Response:

```json
{
  "questions": [
    {
      "itemId": "uuid",
      "category": "Budget",
      "label": "Budget",
      "question": "What budget range are you comfortable with?",
      "priority": 6,
      "optionGuide": [
        "A range helps the freelancer recommend a suitable scope.",
        "You may choose 'Not sure yet' if you need an estimate first."
      ]
    }
  ]
}
```

Responses:

- `200`: `{ "submittedAt": "..." }`
- `400`: invalid answer
- `404`: invalid clarification link

Answers update only currently open items. Non-empty saved answers use
`provenance: "client_form"`; null/blank answers (including “Not sure yet”)
remain unresolved. A snapshot is written for the submission.

### `GET /api/health`

Returns service status. No authentication required.
