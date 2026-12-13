import "dotenv/config";
import cors from "cors";
import express from "express";
import { STANDARD_DECISIONS, SAMPLE_FIXTURES } from "@briefready/schema";
import { deleteExpiredWorkspaces } from "./db/workspaceRepo";
import { workspacesRouter } from "./routes/workspaces";
import { clarifyRouter } from "./routes/clarify";

const app = express();
const allowedOrigin = process.env.ALLOWED_ORIGIN;

app.use(
  cors(
    allowedOrigin
      ? { origin: allowedOrigin }
      : { origin: true },
  ),
);
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    decisionsCount: STANDARD_DECISIONS.length,
    fixturesCount: SAMPLE_FIXTURES.length,
  });
});

app.use("/api/workspaces", workspacesRouter);
app.use("/api/clarify", clarifyRouter);

async function runRetentionCleanup(): Promise<void> {
  try {
    const deletedCount = await deleteExpiredWorkspaces();
    if (deletedCount > 0) {
      console.info(`Removed ${deletedCount} workspace(s) past 30-day retention.`);
    }
  } catch (error) {
    console.error("Workspace retention cleanup failed.", error);
  }
}

void runRetentionCleanup();
const retentionTimer = setInterval(
  () => void runRetentionCleanup(),
  24 * 60 * 60 * 1000,
);
retentionTimer.unref();

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});