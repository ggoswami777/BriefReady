import { Router } from "express";
import {
  createWorkspaceWithItems,
  getWorkspaceById,
  getWorkspaceEditTokenHash,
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

  if (!storedHash) {
    return false;
  }

  return tokenMatches(suppliedToken, storedHash);
}

workspacesRouter.post("/", async (req, res) => {
  const rawText =
    typeof req.body?.rawText === "string" ? req.body.rawText.trim() : "";

  const name =
    typeof req.body?.name === "string" && req.body.name.trim().length > 0
      ? req.body.name.trim()
      : "Untitled workspace";

  if (!rawText) {
    res.status(400).json({
      error: "rawText must contain a client request.",
    });
    return;
  }

  const extractionClient = createConfiguredExtractionClient();
  const analysis = await analyzeRawText(rawText, extractionClient);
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
    workspace: created.workspace,
    items: created.items,
    auditEvents: created.auditEvents,
    editToken,
    clientSlug,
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