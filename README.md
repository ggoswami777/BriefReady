# BriefReady

> Turn vague client messages into quote-grounded project briefs — without inventing requirements.

BriefReady helps freelancers and small agencies turn WhatsApp, email, or Slack requests into a structured project brief. Every source-derived confirmed or unclear decision is linked to an exact quote from the original client message. Anything vague, undecided, or missing remains **To be confirmed**.

## The problem

Client requests can sound clear while leaving the important decisions open:

> “Build a modern website quickly.”

That message does not settle the page count, budget, deadline, content ownership, payment setup, hosting, or definition of done. BriefReady is designed so that an AI-generated brief never quietly turns those unknowns into facts.

## Core rule

> Every fact is supported by an exact client quote, explicitly supplied through the client form, manually edited by the freelancer, or displayed as **To be confirmed**.

## What works

- Extracts all 10 standard project decisions.
- Sorts decisions into `confirmed`, `unclear`, and `missing`.
- Verifies source quotes against the original client message and saves original character offsets for highlights.
- Treats vague statements such as `modern`, `quickly`, `ASAP`, and bare dates such as `15 tareekh` as unclear.
- Safely degrades failed, invalid, or ungrounded AI output to `To be confirmed`.
- Provides editable freelancer workspaces with optimistic item locking.
- Generates deterministic, prioritised clarification questions.
- Provides a no-login client form at `/clarify/:slug`.
- Exports Plain Text, Notion-compatible Markdown, and WhatsApp-ready text.
- Records immutable snapshots after analysis, client-form submissions, and freelancer edits.
- Supports multiple workspaces per browser device and private recovery links.

## Product flow

```text
Client message
    ↓
Structured LLM extraction
    ↓
Zod validation + quote verification
    ↓
Confirmed / Unclear / Missing audit
    ↓
Editable freelancer brief + checklist
    ↓
Prioritised client questions
    ↓
No-login clarification form
    ↓
Updated workspace + exportable brief
```

## Product screenshots

| Create a workspace | Review the source, audit, brief, and questions |
| --- | --- |
| ![BriefReady home page](docs/screenshots/home.png) | ![BriefReady freelancer workspace](docs/screenshots/workspace.png) |

| Client clarification form | Shared export formats |
| --- | --- |
| ![BriefReady client clarification form](docs/screenshots/client-form.png) | ![BriefReady export modal](docs/screenshots/export-modal.png) |

## Ten standard decisions

1. Project type and goal
2. Deliverables and page count
3. Key features
4. Content and assets ownership
5. Timeline
6. Budget
7. Look and feel
8. Domain, hosting and tech
9. Payment setup
10. Definition of done

## How the guardrail works

BriefReady does not trust LLM output directly.

1. The client message is framed as untrusted data using explicit delimiters.
2. The model must return strict structured JSON.
3. Shared Zod schemas validate bucket, quote, null-value, and coverage rules.
4. Every source quote is normalized and checked against the original message.
5. Invalid output receives targeted repair feedback with exact issue paths.
6. The system allows up to two repair retries after the initial attempt.
7. If repair fails or the LLM is unavailable, all decisions safely degrade to `missing` and render as **To be confirmed**.

A fabricated source quote therefore never remains visible as a confirmed or unclear fact.

## Features

### Freelancer workspace

- Original client message with clickable quote highlights.
- Audit cards grouped into Confirmed, Unclear, and Missing.
- Live counters for each bucket.
- Inline brief editing with `expectedVersion` optimistic locking.
- Deliverables checklist generated from confirmed deliverables and features.
- Guardrail run statistics and audit history.
- Workspace switcher, rename, delete, and private recovery link.

### Client clarification form

- No account or login required.
- Shows only unresolved questions and neutral option guides.
- Never exposes source text, freelancer notes, audit events, source quotes, or edit tokens.
- Client answers become `client_form` provenance.
- “Not sure yet” remains unresolved rather than being guessed.

### Shared exports

The backend and frontend use the same formatter from `@briefready/schema`.

- Plain Text
- Notion-compatible Markdown
- WhatsApp-ready message

Every null item value becomes **To be confirmed** in every format.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express 5, TypeScript |
| Database | PostgreSQL |
| Validation | Zod |
| LLM provider | Groq OpenAI-compatible API |
| Testing | Vitest, Supertest |
| Monorepo | Turborepo and npm workspaces |

## Repository structure

```text
apps/
  api/          Express API, PostgreSQL repository, migrations, LLM pipeline
  web/          React frontend and client clarification form

packages/
  schema/       Shared schemas, decision taxonomy, questions, export formatter
  ui/           Shared workspace UI package
  eslint-config/
  typescript-config/

eval/
  golden-set.json   15-case English, Hinglish, and adversarial benchmark

docs/
  API.md, ARCHITECTURE.md, SECURITY.md, DISCLOSURES.md,
  CONTRIBUTIONS.md, EVAL.md, USER_TESTING.md
```

## Local setup

### Prerequisites

- Node.js `>=24`
- npm `>=10.9.3`
- PostgreSQL
- Groq API key for live LLM extraction

### Install dependencies

```bash
npm ci
```

### Configure the API

Copy `.env.example` to `apps/api/.env` and add private local values:

```powershell
Copy-Item .env.example apps/api/.env
```

Required environment variables:

```env
DATABASE_URL=
GROQ_API_KEY=
ALLOWED_ORIGIN=http://localhost:5173
```

Optional LLM settings:

```env
LLM_API_KEY=
LLM_MODEL=openai/gpt-oss-20b
LLM_BASE_URL=https://api.groq.com/openai/v1/chat/completions
LLM_TIMEOUT_MS=12000
```

Never commit a real API key or database URL.

### Run migrations

```bash
npm run migrate --workspace=api
```

### Start development

```bash
npm run dev
```

Or run each app separately:

```bash
npm run dev --workspace=api
npm run dev --workspace=web
```

- Web: `http://localhost:5173`
- API: `http://localhost:4000`
- Health check: `http://localhost:4000/api/health`

### Demo mode without an API

Set `VITE_USE_MOCK_API=true` in `apps/web/.env.local`, or choose **Try Demo** in the interface. Demo mode is for exploring the frontend; it is not a substitute for API-backed persistence or server-side access control.

## Test and build

```bash
# Typecheck all workspaces
npm run check-types

# Secret-free unit and contract tests
npm test

# Build workspaces
npm run build

# Fake-client golden-set evaluation
npm run eval
```

PostgreSQL integration tests require `DATABASE_URL_TEST`:

```bash
npm run test:integration --workspace=api
```

## Evaluation

The repository includes a 15-case golden set:

- 6 English cases
- 6 Hinglish cases
- 3 adversarial prompt-injection cases

The offline fake-client evaluation measures:

- Bucket match rate
- MISSING recall
- Ungrounded quote rate before repair
- Ungrounded quote rate after repair
- Quote checks, rejected quotes, and degraded cases

```bash
npm run eval
```

For a local live-model evaluation with a configured Groq key:

```bash
npm run eval:golden
```

Fake evaluation proves the pipeline and fixtures; it is not a claim about live-model accuracy.

## API overview

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/workspaces` | Create a workspace and analyze source text |
| `GET` | `/api/workspaces/:id` | Load a freelancer workspace |
| `POST` | `/api/workspaces/:id/analyze` | Re-run extraction and guardrails |
| `PATCH` | `/api/workspaces/:id` | Rename a workspace |
| `PATCH` | `/api/workspaces/:id/items/:itemId` | Edit an item with version locking |
| `DELETE` | `/api/workspaces/:id` | Delete a workspace and dependent data |
| `GET` | `/api/workspaces/:id/export` | Export text, Markdown, or WhatsApp format |
| `GET` | `/api/workspaces/:id/snapshots` | List immutable snapshot summaries |
| `GET` | `/api/clarify/:slug` | Load safe unresolved client questions |
| `POST` | `/api/clarify/:slug` | Submit client answers |
| `GET` | `/api/health` | Check API status |

Freelancer endpoints require:

```http
x-edit-token: <private edit token>
```

## Privacy and access model

BriefReady uses capability links rather than user accounts.

- Freelancer access requires a workspace ID and a private edit token.
- The edit token is SHA-256 hashed before database storage.
- Client clarification uses a separate opaque slug.
- Client links cannot read workspace text, audit history, freelancer controls, or edit tokens.
- Workspaces are removed after 30 days by the API cleanup process, or immediately through the delete action.

## Current limitations

- No SSE/WebSocket live updates; freelancers reload to see client-side changes.
- Snapshots are persisted, but there is no snapshot history, diff, or restore UI.
- The golden set has 15 cases; broader live-model evaluation is future work.
- Rate limiting is in-memory and applies per API process.
- No formal accessibility audit has been completed.
- Real participant user-testing findings are not yet recorded.

## Documentation

- [API Contract](docs/API.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security](docs/SECURITY.md)
- [Evaluation](docs/EVAL.md)
- [Disclosures](docs/DISCLOSURES.md)
- [Contributions](docs/CONTRIBUTIONS.md)
- [User Testing](docs/USER_TESTING.md)
- [Windows Run Guide](RUN_GUIDE.md)

## Team

Built for the CodeEncoders Hackathon by:

- **Gaurav Goswami** — backend, database, guardrails, APIs, deployment, and evaluation
- **Pragya Manna** — frontend UX, UI polish, client experience, and frontend/LLM integration

## AI disclosure

- Emergent was used for planning-stage prototype exploration.
- Claude was used for planning and documents.
- Codex was used for code assistance.
- Groq is used inside the product for structured requirement extraction.
- No external productivity integrations are called by BriefReady exports.

---

**BriefReady: from vague client messages to a brief that is ready to trust.**
