import { Router } from "express";
import {
  createWorkspaceWithItems,
  getWorkspaceById,
  getWorkspaceEditTokenHash,
  replaceWorkspaceSourceTextItems,
} from "../db/workspaceRepo";
import { createConfiguredExtractionClient } from "../llm/groqClient";
import { analyzeRawText } from "../services/extractor";
import {
  createOpaqueToken,
  hashToken,
  tokenMatches,
} from "../services/tokens";

export const workspacesRouter = Router();

function readEditToken(
  headerValue: string | string[] | undefined,
): string | null {
  if (typeof headerValue !== "string" || headerValue.trim().length === 0) {
    return null;
  }

  return headerValue;
}

async function hasValidEditToken(
  workspaceId: string,
  suppliedToken: string | null,
): Promise<boolean> {
  if (!suppliedToken) {
    return false;
  }

  const storedHash = await getWorkspaceEditTokenHash(workspaceId);

  return storedHash ? tokenMatches(suppliedToken, storedHash) : false;
}

workspacesRouter.post("/", async (req, res) => {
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
  });

  res.status(201).json({
    ...created,
    editToken,
    clientSlug,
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
});

workspacesRouter.get("/:id", async (req, res) => {
  const workspaceId = req.params.id;
  const editToken = readEditToken(req.header("x-edit-token"));

  if (!(await hasValidEditToken(workspaceId, editToken))) {
    res.status(401).json({
      error: "Valid x-edit-token is required.",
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

  res.json(workspace);
});