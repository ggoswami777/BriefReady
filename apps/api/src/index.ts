import "dotenv/config";
import cors from "cors";
import express from "express";
import { STANDARD_DECISIONS, SAMPLE_FIXTURES } from "@briefready/schema";
import { workspacesRouter } from "./routes/workspaces";

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    decisionsCount: STANDARD_DECISIONS.length,
    fixturesCount: SAMPLE_FIXTURES.length,
  });
});

app.use("/api/workspaces", workspacesRouter);

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});