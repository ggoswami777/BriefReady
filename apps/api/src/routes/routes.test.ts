import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { STANDARD_DECISIONS, type BriefItem } from "@briefready/schema";
import {
  createWorkspaceWithItems,
  deleteWorkspace,
  getWorkspaceById,
} from "../db/workspaceRepo";
import { closePool, query } from "../db/pool";
import { hashToken } from "../services/tokens";
import { clarifyRouter } from "./clarify";
import { workspacesRouter } from "./workspaces";

config({ path: ".env.test" });

function createMissingItems(): BriefItem[] {
  return STANDARD_DECISIONS.map((category) => ({
    id: randomUUID(),
    category,
    label: category,
    bucket: "missing",
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    provenance: "source_text",
    degraded: false,
    version: 1,
  }));
}

async function startTestServer(): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const app = express();
  app.use(express.json());
  app.use("/api/workspaces", workspacesRouter);
  app.use("/api/clarify", clarifyRouter);
  const server = app.listen(0);

  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    throw new Error("Could not start the test HTTP server.");
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}/api`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

describe("workspace and clarification routes", () => {
  beforeAll(() => {
    if (!process.env.DATABASE_URL_TEST) {
      throw new Error(
        "DATABASE_URL_TEST is missing. Add it to apps/api/.env.test before running integration tests.",
      );
    }
  });

  afterAll(async () => {
    await closePool();
  });

  it("renames, exports, and deletes a workspace only with its edit token", async () => {
    const token = `test-token-${randomUUID()}`;
    const created = await createWorkspaceWithItems({
      name: "Route integration test",
      rawText: "A private source message.",
      editTokenHash: hashToken(token),
      clientSlug: `test-route-${randomUUID()}`,
      items: createMissingItems(),
      guardrailLog: {
        attempts: 2,
        quotesRejected: 1,
        itemsRepaired: 1,
        itemsDegraded: 0,
        status: "success",
      },
    });
    const server = await startTestServer();

    try {
      const unauthorized = await fetch(
        `${server.baseUrl}/workspaces/${created.workspace.id}`,
      );
      expect(unauthorized.status).toBe(401);

      const rename = await fetch(
        `${server.baseUrl}/workspaces/${created.workspace.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-edit-token": token,
          },
          body: JSON.stringify({ name: "Renamed workspace" }),
        },
      );
      expect(rename.status).toBe(200);
      expect((await rename.json()).workspace.name).toBe("Renamed workspace");

      const workspace = await getWorkspaceById(created.workspace.id);
      expect(workspace?.guardrailLog).toEqual({
        attempts: 2,
        quotesRejected: 1,
        itemsRepaired: 1,
        itemsDegraded: 0,
        status: "success",
      });

      const exportResponse = await fetch(
        `${server.baseUrl}/workspaces/${created.workspace.id}/export?format=whatsapp`,
        { headers: { "x-edit-token": token } },
      );
      expect(exportResponse.status).toBe(200);
      expect(await exportResponse.text()).toContain("To be confirmed");

      const deletion = await fetch(
        `${server.baseUrl}/workspaces/${created.workspace.id}`,
        { method: "DELETE", headers: { "x-edit-token": token } },
      );
      expect(deletion.status).toBe(204);
    } finally {
      await server.close();
      await deleteWorkspace(created.workspace.id);
    }
  }, 45_000);

  it("returns only open questions and saves client answers without source leakage", async () => {
    const token = `private-edit-token-${randomUUID()}`;
    const rawText =
      "Secret client text that must not be sent to the client form.";
    const created = await createWorkspaceWithItems({
      name: "Clarification route test",
      rawText,
      editTokenHash: hashToken(token),
      clientSlug: `test-clarify-${randomUUID()}`,
      items: createMissingItems(),
    });
    const projectType = created.items.find(
      (item) => item.category === "Project type and goal",
    );
    const budget = created.items.find((item) => item.category === "Budget");
    if (!projectType || !budget) {
      await deleteWorkspace(created.workspace.id);
      throw new Error("The integration-test workspace is missing decisions.");
    }
    const server = await startTestServer();

    try {
      const clarification = await fetch(
        `${server.baseUrl}/clarify/${created.workspace.clientSlug}`,
      );
      expect(clarification.status).toBe(200);
      const publicBody = await clarification.text();
      expect(publicBody).not.toContain(rawText);
      expect(publicBody).not.toContain(token);
      expect(publicBody).not.toContain("auditEvents");
      expect(publicBody).not.toContain('"quote"');
      expect(JSON.parse(publicBody).questions[0].category).toBe(
        "Project type and goal",
      );

      const submitted = await fetch(
        `${server.baseUrl}/clarify/${created.workspace.clientSlug}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            answers: [
              { itemId: projectType.id, value: "A client-confirmed project" },
              { itemId: budget.id, value: null },
            ],
          }),
        },
      );
      expect(submitted.status).toBe(200);
      expect(await submitted.json()).toEqual({
        resolvedItemIds: [projectType.id],
        unresolvedItemIds: [budget.id],
      });

      const saved = await getWorkspaceById(created.workspace.id);
      expect(
        saved?.items.find((item) => item.id === projectType.id),
      ).toMatchObject({
        bucket: "confirmed",
        value: "A client-confirmed project",
        provenance: "client_form",
        quote: null,
      });
      expect(saved?.items.find((item) => item.id === budget.id)).toMatchObject({
        bucket: "missing",
        value: null,
      });

      const snapshots = await query<{ reason: string }>(
        "SELECT reason FROM snapshots WHERE workspace_id = $1",
        [created.workspace.id],
      );
      expect(snapshots.rows.map((row) => row.reason)).toContain(
        "client_answers_submitted",
      );
    } finally {
      await server.close();
      await deleteWorkspace(created.workspace.id);
    }
  }, 45_000);
});
