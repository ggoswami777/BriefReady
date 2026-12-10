import express from "express";
import cors from "cors";
import { STANDARD_DECISIONS, SAMPLE_FIXTURES } from "@briefready/schema";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    decisionsCount: STANDARD_DECISIONS.length,
    fixturesCount: SAMPLE_FIXTURES.length,
  });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});