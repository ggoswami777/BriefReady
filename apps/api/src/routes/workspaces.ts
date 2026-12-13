<<<<<<< HEAD
import { Router, type Request } from "express";
=======
import { Router, type Response } from "express";
>>>>>>> upstream/main
import {
  createWorkspaceWithItems,
  deleteWorkspace,
  getWorkspaceById,
  getWorkspaceEditTokenHash,
  renameWorkspace,
  replaceWorkspaceSourceTextItems,
  updateWorkspaceItem,
  VersionConflictError,
} from "../db/workspaceRepo";
import { createConfiguredExtractionClient } from "../llm/groqClient";
import { analyzeRawText } from "../services/extractor";
import {
<<<<<<< HEAD
=======
  workspaceAnalysisLimiter,
  workspaceCreationLimiter,
} from "../services/rateLimit";
import {
>>>>>>> upstream/main
  createOpaqueToken,
  hashToken,
  tokenMatches,
} from "../services/tokens";
<<<<<<< HEAD
import {
  BucketSchema,
  formatWorkspaceExport,
  getOpenQuestions,
  type WorkspaceExportFormat,
} from "@briefready/schema";


export const workspacesRouter = Router();
const creationWindows = new Map<string, { startedAt: number; count: number }>();
const CREATION_WINDOW_MS = 60_000;
const CREATION_LIMIT = 10;

function isWithinCreationLimit(req: Request): boolean {
  const now = Date.now();
  for (const [ip, window] of creationWindows) {
    if (now - window.startedAt >= CREATION_WINDOW_MS) {
      creationWindows.delete(ip);
    }
  }

  const key = req.ip || req.socket.remoteAddress || "unknown";
  const window = creationWindows.get(key);

  if (!window || now - window.startedAt >= CREATION_WINDOW_MS) {
    creationWindows.set(key, { startedAt: now, count: 1 });
    return true;
  }

  if (window.count >= CREATION_LIMIT) {
    return false;
  }

  window.count += 1;
  return true;
=======
import { BucketSchema } from "@briefready/schema";

export const workspacesRouter = Router();

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
>>>>>>> upstream/main
}

function readEditToken(
  headerValue: string | string[] | undefined,
): string | null {
  if (typeof headerValue !== "string" || headerValue.trim().length === 0) {
    return null;
  }

  return headerValue;
}

<<<<<<< HEAD
=======
function hasValidWorkspaceId(
  workspaceId: string,
): boolean {
  return isUuid(workspaceId);
}

>>>>>>> upstream/main
async function hasValidEditToken(
  workspaceId: string,
  suppliedToken: string | null,
): Promise<boolean> {
<<<<<<< HEAD
  if (!suppliedToken) {
=======
  if (!suppliedToken || !hasValidWorkspaceId(workspaceId)) {
>>>>>>> upstream/main
    return false;
  }

  const storedHash = await getWorkspaceEditTokenHash(workspaceId);

<<<<<<< HEAD
  return storedHash ? tokenMatches(suppliedToken, storedHash) : false;
}

workspacesRouter.post("/", async (req, res) => {
  if (!isWithinCreationLimit(req)) {
    res.status(429).json({
      error: "Workspace creation limit reached. Try again in one minute.",
    });
    return;
  }

  const rawText =
    typeof req.body?.rawText === "string" ? req.body.rawText.trim() : "";

  const name =
    typeof req.body?.name === "string" && req.body.name.trim()
      ? req.body.name.trim()
      : "Untitled workspace";

  if (!rawText) {
    res.status(400).json({
      error: "rawText must contain a client request.",
    });
    return;
  }

  const analysis = await analyzeRawText(
    rawText,
    createConfiguredExtractionClient(),
  );

  const editToken = createOpaqueToken();
  const clientSlug = createOpaqueToken();

  const created = await createWorkspaceWithItems({
    name,
    rawText,
    editTokenHash: hashToken(editToken),
    clientSlug,
    degradedMode: analysis.degradedMode,
    items: analysis.items,
    guardrailLog: analysis.guardrailLog,
  });

  res.status(201).json({
    ...created,
    editToken,
    clientSlug,
    questions: getOpenQuestions(analysis.items),
    guardrailLog: analysis.guardrailLog,
  });
});

workspacesRouter.post("/:id/analyze", async (req, res) => {
  const workspaceId = req.params.id;
  const editToken = readEditToken(req.header("x-edit-token"));

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    res.status(401).json({
      error: "Valid x-edit-token is required.",
    });
    return;
  }

  const existing = await getWorkspaceById(workspaceId);

  if (!existing) {
=======
  return storedHash
    ? tokenMatches(suppliedToken, storedHash)
    : false;
}

async function requireEditToken(
  workspaceId: string,
  headerValue: string | string[] | undefined,
): Promise<"ok" | "not_found" | "unauthorized"> {
  if (!hasValidWorkspaceId(workspaceId)) {
    return "not_found";
  }

  const editToken = readEditToken(headerValue);

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    return "unauthorized";
  }

  return "ok";
}

function sendWorkspaceAccessError(
  result: "not_found" | "unauthorized",
  res: Response,
): void {
  if (result === "not_found") {
>>>>>>> upstream/main
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

<<<<<<< HEAD
  const analysis = await analyzeRawText(
    existing.workspace.rawText,
    createConfiguredExtractionClient(),
  );

  const updated = await replaceWorkspaceSourceTextItems(
    workspaceId,
    analysis.items,
    analysis.degradedMode,
    analysis.guardrailLog,
  );

  if (!updated) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

  const refreshed = await getWorkspaceById(workspaceId);

  res.json({
    workspace: refreshed?.workspace ?? updated.workspace,
    items: refreshed?.items ?? updated.items,
    auditEvents: refreshed?.auditEvents ?? [],
    questions: getOpenQuestions(refreshed?.items ?? updated.items),
    guardrailLog: analysis.guardrailLog,
  });
});

workspacesRouter.patch("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const editToken = readEditToken(req.header("x-edit-token"));

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    res.status(401).json({
      error: "Valid x-edit-token is required.",
    });
    return;
  }

  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 120) {
    res.status(400).json({
      error: "name must contain between 1 and 120 characters.",
=======
  res.status(401).json({
    error: "Valid x-edit-token is required.",
  });
}

workspacesRouter.post(
  "/",
  workspaceCreationLimiter,
  async (req, res) => {
    const rawText =
      typeof req.body?.rawText === "string"
        ? req.body.rawText.trim()
        : "";

    const name =
      typeof req.body?.name === "string" && req.body.name.trim()
        ? req.body.name.trim()
        : "Untitled workspace";

    if (!rawText) {
      res.status(400).json({
        error: "rawText must contain a client request.",
      });
      return;
    }

    if (name.length > 120) {
      res.status(400).json({
        error: "name must be at most 120 characters.",
      });
      return;
    }

    const analysis = await analyzeRawText(
      rawText,
      createConfiguredExtractionClient(),
    );

    const editToken = createOpaqueToken();
    const clientSlug = createOpaqueToken();

    const created = await createWorkspaceWithItems({
      name,
      rawText,
      editTokenHash: hashToken(editToken),
      clientSlug,
      degradedMode: analysis.degradedMode,
      items: analysis.items,
    });

    res.status(201).json({
      ...created,
      editToken,
      clientSlug,
      guardrailLog: analysis.guardrailLog,
    });
  },
);

workspacesRouter.post(
  "/:id/analyze",
  workspaceAnalysisLimiter,
  async (req, res) => {
    const workspaceId = req.params.id;
    const access = await requireEditToken(
      workspaceId,
      req.header("x-edit-token"),
    );

    if (access !== "ok") {
      sendWorkspaceAccessError(access, res);
      return;
    }

    const existing = await getWorkspaceById(workspaceId);

    if (!existing) {
      res.status(404).json({
        error: "Workspace not found.",
      });
      return;
    }

    const analysis = await analyzeRawText(
      existing.workspace.rawText,
      createConfiguredExtractionClient(),
    );

    const updated = await replaceWorkspaceSourceTextItems(
      workspaceId,
      analysis.items,
      analysis.degradedMode,
    );

    if (!updated) {
      res.status(404).json({
        error: "Workspace not found.",
      });
      return;
    }

    const refreshed = await getWorkspaceById(workspaceId);

    res.json({
      workspace: refreshed?.workspace ?? updated.workspace,
      items: refreshed?.items ?? updated.items,
      auditEvents: refreshed?.auditEvents ?? [],
      guardrailLog: analysis.guardrailLog,
    });
  },
);

workspacesRouter.patch("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const access = await requireEditToken(
    workspaceId,
    req.header("x-edit-token"),
  );

  if (access !== "ok") {
    sendWorkspaceAccessError(access, res);
    return;
  }

  const name =
    typeof req.body?.name === "string"
      ? req.body.name.trim()
      : "";

  if (!name || name.length > 120) {
    res.status(400).json({
      error: "name must be a non-empty string of at most 120 characters.",
>>>>>>> upstream/main
    });
    return;
  }

  const workspace = await renameWorkspace(workspaceId, name);
<<<<<<< HEAD
=======

>>>>>>> upstream/main
  if (!workspace) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

  res.json({ workspace });
});

<<<<<<< HEAD
workspacesRouter.delete("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const editToken = readEditToken(req.header("x-edit-token"));

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    res.status(401).json({
      error: "Valid x-edit-token is required.",
    });
    return;
  }

  const deleted = await deleteWorkspace(workspaceId);
  if (!deleted) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

  res.status(204).end();
});

workspacesRouter.get("/:id/export", async (req, res) => {
  const workspaceId = req.params.id;
  const editToken = readEditToken(req.header("x-edit-token"));

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    res.status(401).json({
      error: "Valid x-edit-token is required.",
    });
    return;
  }

  const formats: WorkspaceExportFormat[] = ["text", "markdown", "whatsapp"];
  const format = formats.find((candidate) => candidate === req.query.format);
  if (!format) {
    res.status(400).json({
      error: "format must be text, markdown, or whatsapp.",
    });
    return;
  }

  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

  const webOrigin =
    process.env.ALLOWED_ORIGIN ??
    req.get("origin") ??
    `${req.protocol}://${req.get("host")}`;
  const clarifyUrl = `${webOrigin.replace(/\/$/u, "")}/clarify/${workspace.workspace.clientSlug}`;
  const content = formatWorkspaceExport(
    workspace.workspace.name,
    workspace.items,
    format,
    clarifyUrl,
  );
  res.type("text/plain").send(content);
});

workspacesRouter.patch("/:id/items/:itemId", async (req, res) => {
  const workspaceId = req.params.id;
  const itemId = req.params.itemId;
  const editToken = readEditToken(req.header("x-edit-token"));

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    res.status(401).json({
      error: "Valid x-edit-token is required.",
=======
workspacesRouter.patch("/:id/items/:itemId", async (req, res) => {
  const workspaceId = req.params.id;
  const itemId = req.params.itemId;
  const access = await requireEditToken(
    workspaceId,
    req.header("x-edit-token"),
  );

  if (access !== "ok") {
    sendWorkspaceAccessError(access, res);
    return;
  }

  if (!isUuid(itemId)) {
    res.status(404).json({
      error: "Workspace item not found.",
>>>>>>> upstream/main
    });
    return;
  }

  const bucketResult = BucketSchema.safeParse(req.body?.bucket);
  const expectedVersion = req.body?.expectedVersion;
  const submittedValue = req.body?.value;

  if (!bucketResult.success) {
    res.status(400).json({
      error: "bucket must be confirmed, unclear, or missing.",
    });
    return;
  }

  if (
    typeof expectedVersion !== "number" ||
    !Number.isInteger(expectedVersion) ||
    expectedVersion < 1
  ) {
    res.status(400).json({
      error: "expectedVersion must be a positive integer.",
    });
    return;
  }

  if (
    submittedValue !== null &&
    submittedValue !== undefined &&
    typeof submittedValue !== "string"
  ) {
    res.status(400).json({
      error: "value must be a string or null.",
    });
    return;
  }

  const value =
    bucketResult.data === "confirmed"
      ? typeof submittedValue === "string"
        ? submittedValue.trim()
        : ""
      : null;

  if (bucketResult.data === "confirmed" && !value) {
    res.status(400).json({
      error: "Confirmed items require a non-empty value.",
    });
    return;
  }

  try {
    const item = await updateWorkspaceItem({
      workspaceId,
      itemId,
      bucket: bucketResult.data,
      value,
      expectedVersion,
      actor: "freelancer",
      provenance: "freelancer",
    });

    res.json({ item });
  } catch (error) {
    if (error instanceof VersionConflictError) {
      res.status(409).json({
        error: error.message,
      });
      return;
    }

    if (
      error instanceof Error &&
      error.message === "Workspace item not found."
    ) {
      res.status(404).json({
        error: error.message,
      });
      return;
    }

    res.status(500).json({
      error: "Could not update workspace item.",
    });
  }
});

<<<<<<< HEAD
workspacesRouter.get("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const editToken = readEditToken(req.header("x-edit-token"));

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    res.status(401).json({
      error: "Valid x-edit-token is required.",
    });
=======
workspacesRouter.delete("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const access = await requireEditToken(
    workspaceId,
    req.header("x-edit-token"),
  );

  if (access !== "ok") {
    sendWorkspaceAccessError(access, res);
    return;
  }

  const deleted = await deleteWorkspace(workspaceId);

  if (!deleted) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

  res.status(204).send();
});

workspacesRouter.get("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const access = await requireEditToken(
    workspaceId,
    req.header("x-edit-token"),
  );

  if (access !== "ok") {
    sendWorkspaceAccessError(access, res);
>>>>>>> upstream/main
    return;
  }

  const workspace = await getWorkspaceById(workspaceId);

  if (!workspace) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

<<<<<<< HEAD
  res.json({
    ...workspace,
    questions: getOpenQuestions(workspace.items),
  });
=======
  res.json(workspace);
>>>>>>> upstream/main
});