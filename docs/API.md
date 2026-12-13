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

### `DELETE /api/workspaces/:id`
Deletes the workspace and all dependent data.
Requires `x-edit-token`.

Responses:
- `204`, `401`, or `404`.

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

### `POST /api/clarify/:slug`
Saves client answers.

Request body:
```json
{
  "answers": [
    {
      "itemId": "item-id",
      "value": "We will provide product photos next week"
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