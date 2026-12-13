import express from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const itemId = "c8910f7d-0d7a-4453-a4ea-0715cc5ff531";

const repository = vi.hoisted(() => ({
  getClarifyQuestionsBySlug: vi.fn(),
  submitClientAnswersBySlug: vi.fn(),
  ClientAnswerConflictError: class ClientAnswerConflictError extends Error {
    constructor() {
      super(
        "This question is already resolved. Refresh the clarification page.",
      );
      this.name = "ClientAnswerConflictError";
    }
  },
  InvalidClientAnswerError: class InvalidClientAnswerError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "InvalidClientAnswerError";
    }
  },
}));

vi.mock("../db/workspaceRepo", () => repository);

import { clarifyRouter } from "./clarify";

const app = express();
app.use(express.json());
app.use("/api/clarify", clarifyRouter);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("clarify API contract", () => {
  it("returns only safe unresolved questions for a valid slug", async () => {
    repository.getClarifyQuestionsBySlug.mockResolvedValue([
      {
        itemId,
        category: "Budget",
        label: "Budget",
        question: "What budget range are you comfortable with?",
        priority: 6,
        optionGuide: [
          "A range helps the freelancer recommend a suitable scope.",
          "You may choose 'Not sure yet' if you need an estimate first.",
        ],
      },
    ]);

    const response = await request(app).get(
      "/api/clarify/client-safe-slug",
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      questions: [
        {
          itemId,
          category: "Budget",
          label: "Budget",
          question: "What budget range are you comfortable with?",
          priority: 6,
          optionGuide: [
            "A range helps the freelancer recommend a suitable scope.",
            "You may choose 'Not sure yet' if you need an estimate first.",
          ],
        },
      ],
    });

    const serialized = JSON.stringify(response.body);

    expect(serialized).not.toContain("rawText");
    expect(serialized).not.toContain("auditEvents");
    expect(serialized).not.toContain("editToken");
    expect(serialized).not.toContain("freelancerNotes");
  });

  it("returns 404 for an unknown client slug", async () => {
    repository.getClarifyQuestionsBySlug.mockResolvedValue(null);

    const response = await request(app).get(
      "/api/clarify/unknown-slug",
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBe(
      "Clarification link not found.",
    );
  });

  it("submits a real client answer without returning workspace data", async () => {
    repository.submitClientAnswersBySlug.mockResolvedValue({
      resolvedItemIds: [itemId],
      unresolvedItemIds: [],
    });

    const response = await request(app)
      .post("/api/clarify/client-safe-slug")
      .send({
        answers: [
          {
            itemId,
            value: "INR 40,000 to 50,000",
          },
        ],
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      resolvedItemIds: [itemId],
      unresolvedItemIds: [],
    });

    expect(repository.submitClientAnswersBySlug).toHaveBeenCalledWith(
      "client-safe-slug",
      [
        {
          itemId,
          value: "INR 40,000 to 50,000",
        },
      ],
      {
        writeSnapshots: true,
      },
    );
  });

  it("accepts not sure yet as a valid unresolved response", async () => {
    repository.submitClientAnswersBySlug.mockResolvedValue({
      resolvedItemIds: [],
      unresolvedItemIds: [itemId],
    });

    const response = await request(app)
      .post("/api/clarify/client-safe-slug")
      .send({
        answers: [
          {
            itemId,
            value: "Not sure yet",
          },
        ],
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      resolvedItemIds: [],
      unresolvedItemIds: [itemId],
    });
  });

  it("rejects duplicate answers for the same item", async () => {
    const response = await request(app)
      .post("/api/clarify/client-safe-slug")
      .send({
        answers: [
          {
            itemId,
            value: "INR 40,000",
          },
          {
            itemId,
            value: "INR 50,000",
          },
        ],
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Each item can be answered only once per submission.",
    );
  });
});