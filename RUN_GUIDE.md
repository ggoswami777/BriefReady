# BriefReady setup and feature guide

BriefReady turns a client message into a quote-verified project brief, an
editable deliverables checklist, and prioritized clarification questions. The
web client is React + TypeScript; the API is Express + TypeScript with
PostgreSQL persistence.

## Run locally on Windows (step by step)

Think of BriefReady as two small programs: the **frontend** is the page you see
in your browser, and the **backend** does the work and saves workspaces. The
backend also needs a PostgreSQL database.

### 1. Install the tools

Install **Node.js 24 or newer** from [nodejs.org](https://nodejs.org/). Then
open PowerShell and check that Node and npm are available:

```powershell
node --version
npm --version
```

Use Node.js 24 or newer and npm 10.9.3 or newer. This computer previously
reported Node 22.14.0 and npm 10.9.2, which are older than this project
requires. After installing Node 24, if npm is still older than 10.9.3, run:

```powershell
npm install --global npm@10.9.3
```

Close and reopen PowerShell, then check the versions again.

### 2. Get a Groq API key

1. Open the official [Groq Console](https://console.groq.com/keys) and sign in
   or create an account.
2. Create an API key and copy it somewhere private for the next step. Groq's
   [Free plan](https://console.groq.com/settings/billing/plans) is listed at
   $0, with usage limits. Available models and limits can change; check the
   current [rate limits](https://console.groq.com/docs/rate-limits) in your
   account.
3. Treat the key like a password. Do not send it in chat, put it in frontend
   code, or commit it to GitHub.

### 3. Get a PostgreSQL connection string

BriefReady must have a PostgreSQL database, even if you only want to try it.
You can use PostgreSQL installed on your computer, or a hosted PostgreSQL
provider such as [Neon](https://neon.tech/) or Supabase.

Create a database, then copy its PostgreSQL connection string from the
provider's dashboard. Keep it private too. A connection string usually starts
with `postgresql://`. If the provider gives you a choice, use its pooled
connection string for an application.

### 4. Download the project packages and set the private settings

In PowerShell, go to the BriefReady folder (the folder containing this guide):

```powershell
cd C:\path\to\BriefReady
npm install
if (-not (Test-Path apps\api\.env)) { Copy-Item .env.example apps\api\.env }
notepad apps\api\.env
```

Replace `C:\path\to\BriefReady` with the actual folder location on your
computer. The copy command creates the settings file only if it does not
already exist, so it will not overwrite settings you already have. In Notepad,
fill in `GROQ_API_KEY` with the Groq key and `DATABASE_URL` with the PostgreSQL
connection string. Keep the other settings as shown. Leave `LLM_API_KEY` blank
unless you are using it as the older fallback key name:

```env
PORT=4000
GROQ_API_KEY=paste-your-private-groq-key-here
LLM_API_KEY=
DATABASE_URL=paste-your-private-postgres-connection-string-here
ALLOWED_ORIGIN=http://localhost:5173
```

Save the file and close Notepad. Do not include quote marks around the values.
The `.env` file is private computer-only configuration; never upload it or
paste its contents into a message.

### 5. Prepare the database (once)

In the same PowerShell window, run:

```powershell
npm --prefix apps\api run migrate
```

Wait for it to finish. You should see lines saying migrations were applied or
skipped. If it reports a database connection error, check the `DATABASE_URL`
you copied, and make sure the database exists and is online.

### 6. Start the backend and frontend

Open **two PowerShell windows** in the BriefReady folder. Keep both windows
open while using the app.

In the first window, start the backend:

```powershell
cd C:\path\to\BriefReady
npm --prefix apps\api run dev
```

It should say `API listening on port 4000.`.

In the second window, start the frontend:

```powershell
cd C:\path\to\BriefReady
npm --prefix apps\web run dev
```

The frontend prints a local address, usually `http://localhost:5173/`. Open the
exact address it prints in your browser. Check the backend at
`http://localhost:4000/api/health`; a working backend shows a small JSON
message with `"ok": true`.

If Vite says port 5173 is busy and prints a different port, update
`ALLOWED_ORIGIN` in `apps\api\.env` to match that address (for example,
`http://localhost:5174`), then stop and restart the backend. The browser
address and `ALLOWED_ORIGIN` must match.

### 7. Try it

On the home page, choose **Load a sample message** or paste a pretend client
request, then choose **Analyze & Open Workspace**. The first run may take a
little time. To stop either program, click its PowerShell window and press
**Ctrl+C**.

If you only want to look at the design without setting up Groq or PostgreSQL,
start just the frontend and choose **Try Demo**. Demo mode is for exploring
the screen; it does not save real API-backed workspaces.

### If something goes wrong

- **`node` or `npm` is not recognized:** install Node.js, then reopen
  PowerShell.
- **Database connection error:** check that `DATABASE_URL` is correct and the
  database is online. The API cannot save workspaces without PostgreSQL.
- **The backend says `GROQ_API_KEY or LLM_API_KEY is required`:** add a valid
  key to `GROQ_API_KEY` in `apps\api\.env`, save, and restart the backend.
- **Groq returns an error or analysis times out:** check the key and your
  current model limits in the Groq Console. Once the API is running, failed
  analysis is safely degraded to “To be confirmed.”
- **Frontend cannot reach the API:** check that both PowerShell windows are
  still running and that `ALLOWED_ORIGIN` matches the frontend address.
- **Groq says you reached a limit:** wait for the account limit to reset or
  check the limits page in the Groq Console. Usage limits depend on the
  account and model.

This version of BriefReady is configured for Groq's API. Gemini also has a
limited free tier, but it uses a different API request format; changing
`LLM_BASE_URL` alone will not switch this project to Gemini.

## Using the app

1. On the home page, read the centered introduction, then paste a client
   message or load a sample message. Choose **Analyze & Open Workspace** to
   run the actual analysis flow.
2. The workspace links source quotes to the audit, shows an editable brief and
   checklist, and generates questions from fixed schema templates (not from
   LLM guesses). Use the four mobile tabs or the three-column desktop view.
3. Use **Copy** on a question, **Copy All Questions**, or the green client
   clarification link. The `/clarify/:slug` form only displays unresolved
   questions and neutral option guides.
4. The workspace switcher supports search, rename, delete confirmation, and
   creating up to 20 workspaces per browser. **Copy private link** transfers
   the edit token in the URL fragment; anyone with that link can edit.
5. Use **Export** for Plain Text, Notion Markdown, or WhatsApp-ready text.
   Missing values export as `To be confirmed`. The top bar shows the last save
   time, and the Guardrail tab shows the latest persisted verification counts.
6. Light and dark themes are available from the top bar and persist in the
   browser.

Failed requests show a retry action. If extraction is unavailable, all
decisions are safely marked `To be confirmed` and can still be edited manually.
Workspace data is removed automatically after 30 days, or immediately with
**Delete now**.

## Validation and evaluation

```powershell
npm run build
npm run lint
npm run check-types
npm --prefix packages\schema test
npm --prefix apps\api test
pnpm eval
```

The golden set has 15 labeled cases (6 English, 6 Hinglish, 3 adversarial).
`pnpm eval` calls the configured LLM and measures quote rejection before and
after the real repair/degrade flow, bucket match accuracy, and MISSING recall.
See [docs/EVAL.md](./docs/EVAL.md) for the latest measured results; do not
replace unavailable measurements with estimates.

## Testing status and known limits

- Automated build, lint, type-check, and test commands should be run after
  changes; results are not inferred from the UI.
- Responsive browser emulation is not a physical-phone test.
- Real participant testing is pending until 3–5 people try the flow on their
  own phones. Record only observed behavior in
  [docs/USER_TESTING.md](./docs/USER_TESTING.md); do not invent participant
  counts, quotes, or findings.
- The API checks that both a PostgreSQL connection and an LLM key are present
  before starting. During a running session, an LLM request failure degrades
  that analysis to unresolved decisions.
