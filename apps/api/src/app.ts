import cors from "cors";
import express from "express";
import {
  SAMPLE_FIXTURES,
  STANDARD_DECISIONS,
} from "@briefready/schema";
import { workspacesRouter } from "./routes/workspaces";

export function createApp() {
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

  return app;
}