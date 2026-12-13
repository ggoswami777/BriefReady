import { randomUUID } from "node:crypto";
import { describe, beforeEach, expect, it, vi } from "vitest";
import request from "supertest";
import {
  formatWorkspaceExport,
  STANDARD_DECISIONS,
  type BriefItem,
} from "@briefready/schema";
import { hashToken } from "../services/tokens";
import { resetRateLimits } from "../services/rateLimit";

const workspaceId = "7f3b2f23-8d1c-4a11-8e8a-f5b1f9816c11";
const itemId = "c8910f7d-0d7a-4453-a4ea-0715cc5ff531";
const editToken = "freelancer-edit-token";
const clientSlug = "client-only-slug";

const repository = vi.hoisted(() => ({
  createWorkspaceWithItems: vi.fn(),
  deleteWorkspace: vi.fn(),
  getWorkspaceById: vi.fn(),
  getWorkspaceEditTokenHash: vi.fn(),
  getWorkspaceSnapshots: vi.fn(),
  renameWorkspace: vi.fn(),
  replaceWorkspaceSourceTextItems: vi.fn(),
  updateWorkspaceItem: vi.fn(),
  VersionConflictError: class VersionConflictError extends Error {
    constructor() {
      super("This item was changed by someone else. Reload and try again.");
      this.name = "VersionConflictError";
    }
  },
}));

const extractor = vi.hoisted(() => ({
  analyzeRawText: vi.fn(),
}));

const llm = vi.hoisted(() => ({
  createConfiguredExtractionClient: vi.fn(() => null),
}));

vi.mock("../db/workspaceRepo", () => repository);
vi.mock("../services/extractor", () => extractor);
vi.mock("../llm/groqClient", () => llm);

import { createApp } from "../app";

const app = createApp();

function workspaceRecord() {
  return {
    id: workspaceId,
    name: "Test workspace",
    rawText: "Build a website.",
    clientSlug,
    degradedMode: false,
    createdAt: new Date("2026-12-13T00:00:00.000Z"),
    updatedAt: new Date("2026-12-13T00:00:00.000Z"),
  };
}

function missingItems(): BriefItem[] {
  return STANDARD_DECISIONS.map((category, index) => ({
    id: `export-item-${index}`,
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

beforeEach(() => {
  vi.clearAllMocks();
  resetRateLimits();
  process.env.ALLOWED_ORIGIN = "https://web.example";

  repository.getWorkspaceEditTokenHash.mockResolvedValue(hashToken(editToken));

  repository.getWorkspaceById.mockResolvedValue({
    workspace: workspaceRecord(),
    items: [],
    auditEvents: [],
  });

  extractor.analyzeRawText.mockResolvedValue({
    items: [],
    degradedMode: false,
    guardrailLog: {
      attempts: 1,
      quotesChecked: 0,
      quotesRejected: 0,
      itemsRepaired: 0,
      itemsDegraded: 0,
      status: "success",
    },
  });
});

describe("workspace API contract", () => {
  it("returns health without authentication", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.decisionsCount).toBe(10);
  });

  it("rejects a missing freelancer edit token", async () => {
    const response = await request(app).get(`/api/workspaces/${workspaceId}`);

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Valid x-edit-token is required.");
  });

  it("lists snapshot summaries only with a valid freelancer edit token", async () => {
    repository.getWorkspaceSnapshots.mockResolvedValue([
      {
        id: "snapshot-id",
        versionNo: 1,
        stage: "ai_audit",
        label: "Initial AI audit",
        createdAt: new Date("2026-12-13T00:00:00.000Z"),
        bucketCounts: { confirmed: 1, unclear: 2, missing: 7 },
      },
    ]);

    const unauthorized = await request(app).get(
      `/api/workspaces/${workspaceId}/snapshots`,
    );
    expect(unauthorized.status).toBe(401);
    expect(repository.getWorkspaceSnapshots).not.toHaveBeenCalled();

    const authorized = await request(app)
      .get(`/api/workspaces/${workspaceId}/snapshots`)
      .set("x-edit-token", editToken);
    expect(authorized.status).toBe(200);
    expect(authorized.body.snapshots).toEqual([
      expect.objectContaining({
        versionNo: 1,
        stage: "ai_audit",
        bucketCounts: { confirmed: 1, unclear: 2, missing: 7 },
      }),
    ]);
  });

  it("rejects a client slug as a freelancer workspace route id", async () => {
    const response = await request(app)
      .get(`/api/workspaces/${clientSlug}`)
      .set("x-edit-token", clientSlug);

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Workspace not found.");
  });

  it("rejects a client slug as the freelancer edit token", async () => {
    const response = await request(app)
      .get(`/api/workspaces/${workspaceId}`)
      .set("x-edit-token", clientSlug);

    expect(response.status).toBe(401);
  });

  it("returns 409 for a stale item version", async () => {
    repository.updateWorkspaceItem.mockRejectedValue(
      new repository.VersionConflictError(),
    );

    const response = await request(app)
      .patch(`/api/workspaces/${workspaceId}/items/${itemId}`)
      .set("x-edit-token", editToken)
      .send({
        bucket: "confirmed",
        value: "INR 50,000",
        expectedVersion: 1,
      });

    expect(response.status).toBe(409);
    expect(response.body.error).toContain("Reload and try again");
  });

  it("rejects invalid item schema input before repository mutation", async () => {
    const response = await request(app)
      .patch(`/api/workspaces/${workspaceId}/items/${itemId}`)
      .set("x-edit-token", editToken)
      .send({
        bucket: "confirmed",
        value: "",
        expectedVersion: 1,
      });

    expect(response.status).toBe(400);
    expect(repository.updateWorkspaceItem).not.toHaveBeenCalled();
  });

  it("renames a workspace only with a valid edit token", async () => {
    repository.renameWorkspace.mockResolvedValue({
      ...workspaceRecord(),
      name: "Renamed workspace",
    });

    const response = await request(app)
      .patch(`/api/workspaces/${workspaceId}`)
      .set("x-edit-token", editToken)
      .send({
        name: "Renamed workspace",
      });

    expect(response.status).toBe(200);
    expect(response.body.workspace.name).toBe("Renamed workspace");
    expect(repository.renameWorkspace).toHaveBeenCalledWith(
      workspaceId,
      "Renamed workspace",
    );
  });

  it("deletes a workspace only with a valid edit token", async () => {
    repository.deleteWorkspace.mockResolvedValue(true);

    const response = await request(app)
      .delete(`/api/workspaces/${workspaceId}`)
      .set("x-edit-token", editToken);

    expect(response.status).toBe(204);
    expect(repository.deleteWorkspace).toHaveBeenCalledWith(workspaceId);
  });

  it("returns byte-identical shared formatter output for an authorized export", async () => {
    const details = {
      workspace: workspaceRecord(),
      items: missingItems(),
      auditEvents: [],
    };
    repository.getWorkspaceById.mockResolvedValue(details);

    const response = await request(app)
      .get(`/api/workspaces/${workspaceId}/export?format=whatsapp`)
      .set("x-edit-token", editToken);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/plain");
    expect(response.text).toBe(
      formatWorkspaceExport(
        {
          workspaceName: details.workspace.name,
          items: details.items,
          clientClarifyUrl: `https://web.example/clarify/${clientSlug}`,
        },
        "whatsapp",
      ),
    );
    expect(response.text).toContain("To be confirmed");
  });

  it("rejects an unsupported export format", async () => {
    const response = await request(app)
      .get(`/api/workspaces/${workspaceId}/export?format=pdf`)
      .set("x-edit-token", editToken);

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "format must be text, markdown, or whatsapp.",
    );
  });

  it("limits repeated workspace creation requests", async () => {
    repository.createWorkspaceWithItems.mockResolvedValue({
      workspace: {
        ...workspaceRecord(),
        id: randomUUID(),
      },
      items: [],
      auditEvents: [],
    });

    for (let requestNumber = 0; requestNumber < 5; requestNumber += 1) {
      const response = await request(app)
        .post("/api/workspaces")
        .send({
          name: `Workspace ${requestNumber}`,
          rawText: "Build a website.",
        });

      expect(response.status).toBe(201);
    }

    const limitedResponse = await request(app).post("/api/workspaces").send({
      name: "Workspace 6",
      rawText: "Build a website.",
    });

    expect(limitedResponse.status).toBe(429);
    expect(limitedResponse.body.error).toContain("Rate limit exceeded");
    expect(limitedResponse.headers["retry-after"]).toBeDefined();
  });

  it("creates a workspace with an opaque edit token and runs analysis only with that token", async () => {
    const created = {
      workspace: workspaceRecord(),
      items: missingItems(),
      auditEvents: [],
      guardrailLog: {
        attempts: 1,
        quotesRejected: 0,
        itemsRepaired: 0,
        itemsDegraded: 0,
        status: "success" as const,
      },
    };

    repository.createWorkspaceWithItems.mockResolvedValue(created);
    repository.replaceWorkspaceSourceTextItems.mockResolvedValue(created);

    const createResponse = await request(app).post("/api/workspaces").send({
      name: "Contract workspace",
      rawText: "Build a website for a local business.",
    });

    expect(createResponse.status).toBe(201);
    expect(createResponse.body.workspace.id).toBe(workspaceId);
    expect(createResponse.body.editToken).toEqual(expect.any(String));
    expect(createResponse.body.editToken).not.toHaveLength(0);
    expect(createResponse.body.clientSlug).toEqual(expect.any(String));

    const noTokenAnalysis = await request(app).post(
      `/api/workspaces/${workspaceId}/analyze`,
    );

    expect(noTokenAnalysis.status).toBe(401);

    const analysisResponse = await request(app)
      .post(`/api/workspaces/${workspaceId}/analyze`)
      .set("x-edit-token", editToken);

    expect(analysisResponse.status).toBe(200);
    expect(repository.replaceWorkspaceSourceTextItems).toHaveBeenCalled();
  });
});
