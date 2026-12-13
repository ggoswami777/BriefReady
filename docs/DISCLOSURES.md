# Disclosures

## Open-Source Libraries & Tools

Versions below are taken from the workspace `package.json` files (root, `apps/api`, `apps/web`, and `packages/schema`).

| Package | Version (declared) | Typical Licence | Workspace |
| :--- | :--- | :--- | :--- |
| `express` | `^5.3.0` | MIT | `apps/api` |
| `cors` | `^2.8.6` | MIT | `apps/api` |
| `dotenv` | `^18.0.10` | BSD-2-Clause | `apps/api` |
| `pg` | `^8.23.1` | MIT | `apps/api` |
| `tsx` | `^4.23.15` | MIT | `apps/api` |
| `zod` | `^3.23.8` | MIT | `packages/schema` |
| `zod-to-json-schema` | `^3.25.2` | ISC | `apps/api` |
| `react` / `react-dom` | `^19.3.1` | MIT | `apps/web` |
| `react-router-dom` | `^7.0.0` | MIT | `apps/web` |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.5` | MIT | `apps/web` |
| `lucide-react` | `^1.91.0` | ISC | `apps/web` |
| `vite` / `@vitejs/plugin-react` | `^8.4.0` / `^6.3.0` | MIT | `apps/web` |
| `vitest` | `^5.1.2` | MIT | `apps/api`, `apps/web`, `packages/schema` |
| `supertest` | `^7.3.2` | MIT | `apps/api` |
| `turbo` | `^2.11.14` | MIT | root |
| `typescript` | `7.0.2` / `^7.0.2` / `~6.0.3` | Apache-2.0 | root, `apps/api`, `apps/web` |
| `prettier` | `3.9.6` | MIT | root |
| `eslint` / `typescript-eslint` | `^10.15.0` / `^8.73.0` | MIT | `apps/web` |

## LLM Provider & Model

- **Provider:** Groq (`https://api.groq.com/openai/v1/chat/completions`, configured via `LLM_BASE_URL` in `.env.example` and `apps/api/src/llm/groqClient.ts`).
- **Model:** `openai/gpt-oss-20b` (default in `.env.example` and `groqClient.ts`).

## Database & Hosting

- **Database:** PostgreSQL (`pg` driver; configured via `DATABASE_URL` in `apps/api/src/config.ts` and `apps/api/src/db/pool.ts`). Deployed environment uses hosted PostgreSQL (Neon).
- **API Hosting:** Render Web Service (`apps/api`, configured with `NODE_ENV=production`, `PORT=10000`, `ALLOWED_ORIGIN`).

## Evaluation Dataset

- `eval/golden-set.json` is our own 15-case benchmark (English, Hinglish, and adversarial prompt-injection cases). No external datasets are used.

## External Integrations

No external integrations. Exports are plain text for copy-paste; no external service is called.

## Prototype & AI Assistant Usage

- **Emergent prototype:** Created during the planning stage before the build window.
- **AI assistants:** Claude was used for planning and documents; Codex was used for code.
