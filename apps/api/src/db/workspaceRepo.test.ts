import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
<<<<<<< HEAD
=======
import {
  getClarifyQuestionsBySlug,
  submitClientAnswersBySlug,
} from "./workspaceRepo";
>>>>>>> upstream/main

config({ path: ".env.test" });

import {
  createWorkspaceWithItems,
  deleteWorkspace,
  getWorkspaceById,
  updateWorkspaceItem,
  VersionConflictError,
} from "./workspaceRepo";
import { closePool } from "./pool";
import { STANDARD_DECISIONS, type BriefItem } from "@briefready/schema";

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

describe("workspace repository", () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_URL_TEST) {
      throw new Error(
        "DATABASE_URL_TEST is missing. Add it to apps/api/.env.test before running integration tests.",
      );
    }
  });

  afterAll(async () => {
    await closePool();
  });

  it("creates all ten decisions, persists them, audits edits, and rejects stale versions", async () => {
    const created = await createWorkspaceWithItems({
      name: "Repository integration test",
      rawText: "Build a website for my shoe brand.",
      editTokenHash: "test-hash",
      clientSlug: `test-slug-${randomUUID()}`,
      items: createMissingItems(),
    });

    try {
      expect(created.items).toHaveLength(10);
      expect(created.auditEvents).toHaveLength(1);
      expect(created.auditEvents[0]?.action).toBe("workspace_created");

      const saved = await getWorkspaceById(created.workspace.id);

      expect(saved).not.toBeNull();
      expect(saved?.items).toHaveLength(10);

      const budget = saved?.items.find((item) => item.category === "Budget");

      expect(budget).toBeDefined();

      const updated = await updateWorkspaceItem({
        workspaceId: created.workspace.id,
        itemId: budget!.id,
        bucket: "confirmed",
        value: "INR 40,000 to 50,000",
        expectedVersion: 1,
        actor: "freelancer",
        provenance: "freelancer",
      });

      expect(updated.version).toBe(2);
      expect(updated.provenance).toBe("freelancer");
      expect(updated.value).toBe("INR 40,000 to 50,000");

      await expect(
        updateWorkspaceItem({
          workspaceId: created.workspace.id,
          itemId: budget!.id,
          bucket: "confirmed",
          value: "INR 60,000",
          expectedVersion: 1,
          actor: "freelancer",
          provenance: "freelancer",
        }),
      ).rejects.toBeInstanceOf(VersionConflictError);

      const afterUpdate = await getWorkspaceById(created.workspace.id);

      expect(
        afterUpdate?.auditEvents.some(
          (event) => event.action === "item_updated",
        ),
      ).toBe(true);
    } finally {
      await deleteWorkspace(created.workspace.id);
    }
  }, 45_000);
<<<<<<< HEAD
});
=======

  it("persists client-form answers while not sure yet remains unresolved", async () => {
    const clientSlug = `clarify-${randomUUID()}`;

    const created = await createWorkspaceWithItems({
      name: "Clarification integration test",
      rawText: "Build a website.",
      editTokenHash: "test-hash",
      clientSlug,
      items: createMissingItems(),
    });

    try {
      const questions = await getClarifyQuestionsBySlug(clientSlug);

      expect(questions).not.toBeNull();
      expect(questions).toHaveLength(10);

      const budgetQuestion = questions?.find(
        (question) => question.category === "Budget",
      );

      const timelineQuestion = questions?.find(
        (question) => question.category === "Timeline",
      );

      expect(budgetQuestion).toBeDefined();
      expect(timelineQuestion).toBeDefined();

      const submission = await submitClientAnswersBySlug(
        clientSlug,
        [
          {
            itemId: budgetQuestion!.itemId,
            value: "INR 40,000 to 50,000",
          },
          {
            itemId: timelineQuestion!.itemId,
            value: "Not sure yet",
          },
        ],
        {
          writeSnapshots: true,
        },
      );

      expect(submission).toEqual({
        resolvedItemIds: [budgetQuestion!.itemId],
        unresolvedItemIds: [timelineQuestion!.itemId],
      });

      const reloaded = await getWorkspaceById(created.workspace.id);
      const budget = reloaded?.items.find((item) => item.category === "Budget");
      const timeline = reloaded?.items.find(
        (item) => item.category === "Timeline",
      );

      expect(budget?.bucket).toBe("confirmed");
      expect(budget?.value).toBe("INR 40,000 to 50,000");
      expect(budget?.provenance).toBe("client_form");
      expect(budget?.quote).toBeNull();
      expect(budget?.quoteStart).toBeNull();
      expect(budget?.quoteEnd).toBeNull();
      expect(budget?.version).toBe(2);

      expect(timeline?.bucket).toBe("missing");
      expect(timeline?.value).toBeNull();
      expect(timeline?.provenance).toBe("source_text");
      expect(timeline?.version).toBe(1);

      const questionsAfterSubmission =
        await getClarifyQuestionsBySlug(clientSlug);

      expect(
        questionsAfterSubmission?.some(
          (question) => question.itemId === budgetQuestion!.itemId,
        ),
      ).toBe(false);

      expect(
        questionsAfterSubmission?.some(
          (question) => question.itemId === timelineQuestion!.itemId,
        ),
      ).toBe(true);
    } finally {
      await deleteWorkspace(created.workspace.id);
    }
  }, 45_000);
});
>>>>>>> upstream/main
