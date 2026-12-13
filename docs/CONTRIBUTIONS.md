# Contributions

Planned ownership vs. recorded `git log` history on `main`:

## Gaurav (`ggoswami777` / `Gaurav goswami`) — Planned G1 to G13

| Task | Scope | Git Log Status |
| :--- | :--- | :--- |
| G1–G2 | Monorepo, `@briefready/schema`, API skeleton, `.env.example` | Recorded (`chore(g2): add schema package, api skeleton, env example, and readme`, PR #1) |
| G3–G4 | PostgreSQL persistence, migrations, `workspaceRepo` | Recorded (`feat(api): add workspace persistence and migrations`, PR #3) |
| G5 | Quote verifier, guardrail validator, workspace routes | Recorded (`feat(api): complete G5 guardrail, tokens, workspace repo, and routes`) |
| G6 | Repairable LLM analysis loop (`analyzeRawText`, `GroqExtractionClient`) | Recorded (`feat(api): add repairable LLM analysis guardrails`, PR #9) |
| G7 | Workspace edit-token auth, `PATCH`/`DELETE`, rate limiting | Recorded (`feat(api): secure workspace endpoints and add rate limits`, PR #12) |
| G8 | Production config (`config.ts`), CORS, `/api/health`, Render readiness | Recorded (`feat(api): add production config and deployment readiness`) |
| G9 | `/api/clarify/:slug` endpoints & `client_form` provenance | Recorded (`feat(api): add clarify endpoints and client_form provenance handling (G9)`, PR #13) |
| G10 | Immutable versioned `snapshots` table, migration, writes, `GET /snapshots`, tests | Recorded (`5bd2d66`, `07c4334`, `fa3ca6f`) |
| G11 | Shared export formatter (`text`, `markdown`, `whatsapp`) | Recorded (`feat(exports): share workspace export formats across api and web`, PR #16) |
| G12 | Guardrail integration tests, `runCiEval.ts`, CI workflow | Recorded (`test(api,ci,eval): add guardrail integration tests, golden-set eval runner, and CI workflow (G12)`, PR #17) |
| G13 | Documentation (`README.md`, `ARCHITECTURE.md`, `SECURITY.md`, `DISCLOSURES.md`, `CONTRIBUTIONS.md`, `API.md`) | Added in `gaurav/g13-docs` |

## Pragya (`pragya-manna` / `Pragya Manna`) — Planned P1 to P13

| Planned Scope | Git Log Observations |
| :--- | :--- |
| P1–P13 (Frontend UI, UX polish, Groq/API wiring, testing) | `git log` records Pragya's commits and PRs `#14` (`added ui`, `gaurav/web-scaffold` UI work) and `#15` (`Added the ui finish and integrated groq api`). |
| Cross-check differences | Several `p5` and `p6` branches in `git log` (`gaurav/p5-editable-brief`, `gaurav/p6-prompt-v2-eval`, `feat(web): add source audit and quote highlights`) were committed under `ggoswami777`, and G11/G12 also included web export tests and CI updates. |
