import cors from "cors";
import express, {
  type ErrorRequestHandler,
  type RequestHandler,
} from "express";
import { STANDARD_DECISIONS } from "@briefready/schema";
import { getRuntimeConfig } from "./config";
import { workspacesRouter } from "./routes/workspaces";
import { clarifyRouter } from "./routes/clarify";

function createCorsMiddleware(): RequestHandler {
  const { allowedOrigins } = getRuntimeConfig();

  return cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin is not allowed by CORS."));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "x-edit-token"],
    maxAge: 86_400,
  });
}

const apiErrorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next,
) => {
  if (
    error instanceof Error &&
    error.message === "Origin is not allowed by CORS."
  ) {
    res.status(403).json({
      error: "Origin is not allowed by CORS.",
    });
    return;
  }

  if (error instanceof SyntaxError) {
    res.status(400).json({
      error: "Request body must contain valid JSON.",
    });
    return;
  }

  res.status(500).json({
    error: "Unexpected API error.",
  });
};

export function createApp() {
  const app = express();

  app.use(createCorsMiddleware());
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "briefready-api",
      decisionsCount: STANDARD_DECISIONS.length,
    });
  });
  app.use("/api/clarify", clarifyRouter);
  app.use("/api/workspaces", workspacesRouter);
  app.use(apiErrorHandler);

  return app;
}