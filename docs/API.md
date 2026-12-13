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
Creates a workspace.

Request body:
```json
{
  "name": "Shoe store website",
  "rawText": "Hi, I need an e-commerce website..."
}
```

Responses:
- `201`: `{ "workspace": Workspace, "editToken": "...", "clientSlug": "..." }`
- `400`: invalid or blank `rawText`
- `429`: rate limit exceeded

### `POST /api/workspaces/:id/analyze`
Runs extraction, quote validation, repair, degradation, coverage fill, and deterministic question generation.
Requires `x-edit-token`.

Responses:
- `200`: `{ "items": Item[], "questions": Question[], "guardrailLog": GuardrailLog }`
- `401`: missing or invalid edit token
- `404`: workspace does not exist
- `409`: analysis already in progress
- `429`: analysis rate limit exceeded

### `GET /api/workspaces/:id`
Gets the full freelancer workspace.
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

### `GET /api/workspaces/:id/export?format=text|markdown|whatsapp`
Exports the workspace. A null item value must render as `To be confirmed`.
Requires `x-edit-token`.

### `GET /api/clarify/:slug`
Returns unresolved client questions and neutral option guides only.
It must never return source text, audit items, freelancer notes, or edit tokens.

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
- `200`: `{ "items": Item[] }`
- `400`: invalid answer
- `404`: invalid clarification link

Saved answers use `provenance: "client_form"`. “Not sure yet” remains unresolved.

### `GET /api/health`
Returns service status. No authentication required.