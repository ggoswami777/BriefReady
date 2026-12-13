# BriefReady

BriefReady turns messy client messages into a structured, zero-assumption project brief across ten standard decisions. Every confirmed item is backed by an exact, verified quote from the client message, while anything vague or missing stays `To be confirmed` and becomes a prioritized clarification question. Freelancers can edit items, share a safe client clarification link, export the brief, and inspect immutable versioned snapshots.

**Core rule:** Every fact is quoted verbatim from the client (or explicitly confirmed via the client form or freelancer edit), or else displays `To be confirmed`.

## Implemented Features

- **AI extraction & quote verification (`POST /api/workspaces/:id/analyze`):** Extracts all 10 `STANDARD_DECISIONS`, downgrades vague confirmed items (`modern`, `quickly`, `ASAP`, `simple`, bare `15 tareekh`, etc.) to `unclear`, verifies contiguous source quotes with exact character offsets, retries up to 2 repair attempts, and degrades safely on repeated failure.
- **Freelancer workspace (`/w/:id`):** Side-by-side source text with highlighted quote spans, bucketed audit cards (`confirmed`, `unclear`, `missing`), inline item editor with optimistic locking (`expectedVersion`), deliverable checklist, and brief copy/export modal.
- **Shared export formats (`GET /api/workspaces/:id/export`):** Plain text, Notion-compatible Markdown table, and WhatsApp-friendly bold headings, shared between API and web via `@briefready/schema`.
- **Client clarification form (`/clarify/:slug`):** Exposes only unresolved questions and neutral option guides; hides raw source text, audit events, edit tokens, and freelancer notes. Substantive answers promote items to `confirmed` (`client_form` provenance); `"Not sure yet"` leaves them unresolved.
- **Immutable snapshots (`GET /api/workspaces/:id/snapshots`):** Transactional, append-only snapshots recorded after analysis, client form submission, and freelancer edits (with a PostgreSQL trigger rejecting `UPDATE`s).

## Prerequisites

- **Node.js** `>=24`
- **npm** `10.9.3` (see `packageManager` in `package.json`)
- **PostgreSQL** (e.g. Neon or local Postgres) for `apps/api` persistence and integration tests

## Installation

```bash
npm ci
```

## Environment Variables

Copy `.env.example` to `apps/api/.env` (and `apps/api/.env.test` for DB integration tests) without committing real secrets:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment (`development`, `test`, `production`) | `development` |
| `PORT` | API HTTP port | `4000` |
| `DATABASE_URL` | PostgreSQL connection string | *(required for API persistence)* |
| `GROQ_API_KEY` | Groq API key for live extraction | *(optional; see below)* |
| `LLM_API_KEY` | Fallback LLM API key if `GROQ_API_KEY` is unset | *(optional)* |
| `LLM_MODEL` | LLM model identifier | `openai/gpt-oss-20b` |
| `LLM_BASE_URL` | OpenAI-compatible chat completions endpoint | `https://api.groq.com/openai/v1/chat/completions` |
| `LLM_TIMEOUT_MS` | LLM request timeout in ms (`1000`–`60000`) | `12000` |
| `SNAPSHOTS_ENABLED` | Snapshot toggle flag in `.env.example` | `true` |
| `ALLOWED_ORIGIN` | Comma-separated CORS origins (required in `production`) | `http://localhost:5173` |

## Running Without a Real LLM Key

- **API fallback mode:** If neither `GROQ_API_KEY` nor `LLM_API_KEY` is set, `createConfiguredExtractionClient()` returns `null` and `analyzeRawText()` uses the deterministic local `fallbackExtract()` path.
- **Web mock/demo mode:** Set `VITE_USE_MOCK_API=true` in `apps/web/.env.local` to run the frontend against `localStorage` without a backend server.

## Common Commands

```bash
# Run database migrations
npm run migrate --workspace=api

# Start dev servers (all workspaces via Turborepo)
npm run dev

# Typecheck all workspaces
npm run check-types

# Run unit & contract tests (no DB or LLM key required)
npm test

# Run PostgreSQL integration tests (requires DATABASE_URL_TEST or DATABASE_URL)
npm run test:integration

# Run offline CI evaluation (FakeLLMClient against eval/golden-set.json)
npm run eval

# Run live Groq golden-set evaluation (requires GROQ_API_KEY)
npm run eval:golden

# Build web & API workspaces
npm run build
```

## Repository Structure

```text
apps/
  api/          Express 5 API, PostgreSQL repo, migrations, LLM client, eval scripts
  web/          React 19 + Vite + Tailwind frontend
packages/
  schema/       Shared Zod schemas, 10 standard decisions, question templates, export formatter
  ui/           Shared UI package from workspace template
  eslint-config/
  typescript-config/
eval/
  golden-set.json   15-case English, Hinglish, and adversarial extraction benchmark
docs/
  API.md, ARCHITECTURE.md, CONTRIBUTIONS.md, DISCLOSURES.md, EVAL.md, SECURITY.md, USER_TESTING.md
```

## Documentation

- [API Contract](docs/API.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security](docs/SECURITY.md)
- [Disclosures](docs/DISCLOSURES.md)
- [Evaluation Results](docs/EVAL.md)
- [Contributions](docs/CONTRIBUTIONS.md)
- [User Testing](docs/USER_TESTING.md)
- [Run Guide](RUN_GUIDE.md)
