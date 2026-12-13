import { Router, type Response } from "express";
import {
  createWorkspaceWithItems,
  deleteWorkspace,
  getWorkspaceById,
  getWorkspaceEditTokenHash,
  getWorkspaceSnapshots,
  renameWorkspace,
  replaceWorkspaceSourceTextItems,
  updateWorkspaceItem,
  VersionConflictError,
} from "../db/workspaceRepo";
import { createConfiguredExtractionClient } from "../llm/groqClient";
import { analyzeRawText } from "../services/extractor";
import {
  workspaceAnalysisLimiter,
  workspaceCreationLimiter,
} from "../services/rateLimit";
import { createOpaqueToken, hashToken, tokenMatches } from "../services/tokens";
import {
  BucketSchema,
  formatWorkspaceExport,
  getOpenQuestions,
  isWorkspaceExportFormat,
} from "@briefready/schema";
export const workspacesRouter = Router();
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function readEditToken(
  headerValue: string | string[] | undefined,
): string | null {
  if (typeof headerValue !== "string" || headerValue.trim().length === 0) {
    return null;
  }

  return headerValue;
}

async function requireEditToken(
  workspaceId: string,
  headerValue: string | string[] | undefined,
): Promise<"ok" | "not_found" | "unauthorized"> {
  if (!isUuid(workspaceId)) {
    return "not_found";
  }

  const suppliedToken = readEditToken(headerValue);
  if (!suppliedToken) {
    return "unauthorized";
  }
  const storedHash = await getWorkspaceEditTokenHash(workspaceId);

  return storedHash && tokenMatches(suppliedToken, storedHash)
    ? "ok"
    : "unauthorized";
}

function sendWorkspaceAccessError(
  result: "not_found" | "unauthorized",
  res: Response,
): void {
  if (result === "not_found") {
    res.status(404).json({ error: "Workspace not found." });
    return;
  }

  res.status(401).json({ error: "Valid x-edit-token is required." });
}

workspacesRouter.post("/", workspaceCreationLimiter, async (req, res) => {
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

  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 120) {
    res.status(400).json({
      error: "name must contain between 1 and 120 characters.",
    });
    return;
  }

  const workspace = await renameWorkspace(workspaceId, name);

  if (!workspace) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

  res.json({ workspace });
});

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

  res.status(204).end();
});

workspacesRouter.get("/:id/export", async (req, res) => {
  const workspaceId = req.params.id;
  const access = await requireEditToken(
    workspaceId,
    req.header("x-edit-token"),
  );
  if (access !== "ok") {
    sendWorkspaceAccessError(access, res);
    return;
  }

  const format = req.query.format ?? "text";
  if (!isWorkspaceExportFormat(format)) {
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
    {
      workspaceName: workspace.workspace.name,
      items: workspace.items,
      clientClarifyUrl: clarifyUrl,
    },
    format,
  );
  res.type("text/plain").send(content);
});

workspacesRouter.get("/:id/snapshots", async (req, res) => {
  const workspaceId = req.params.id;
  const access = await requireEditToken(
    workspaceId,
    req.header("x-edit-token"),
  );
  if (access !== "ok") {
    sendWorkspaceAccessError(access, res);
    return;
  }

  const snapshots = await getWorkspaceSnapshots(workspaceId);
  res.json({ snapshots });
});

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
    res.status(404).json({ error: "Workspace item not found." });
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

workspacesRouter.get("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const access = await requireEditToken(
    workspaceId,
    req.header("x-edit-token"),
  );
  if (access !== "ok") {
    sendWorkspaceAccessError(access, res);
    return;
  }

  const workspace = await getWorkspaceById(workspaceId);

  if (!workspace) {
    res.status(404).json({
      error: "Workspace not found.",
    });
    return;
  }

  res.json({
    ...workspace,
    questions: getOpenQuestions(workspace.items),
  });
});
