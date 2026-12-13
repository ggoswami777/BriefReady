import { Router } from "express";
<<<<<<< HEAD
import { z } from "zod";
import {
  getOpenQuestions,
  ItemSchema,
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
import { getWorkspaceById } from "../db/workspaceRepo";
import { query, withTransaction } from "../db/pool";

export const clarifyRouter = Router();

const AnswerSchema = z.object({
  itemId: z.string().uuid(),
  value: z.string().nullable(),
});

const SubmitSchema = z.object({
  answers: z.array(AnswerSchema),
});

type ClarifyItemRow = {
  id: string;
  category: DecisionCategory;
  label: string;
  bucket: BriefItem["bucket"];
  value: string | null;
  quote: string | null;
  quote_start: number | null;
  quote_end: number | null;
  provenance: BriefItem["provenance"];
  degraded: boolean;
  version: number;
};

function toItem(row: ClarifyItemRow): BriefItem {
  return {
    id: row.id,
    category: row.category,
    label: row.label,
    bucket: row.bucket,
    value: row.value,
    quote: row.quote,
    quoteStart: row.quote_start,
    quoteEnd: row.quote_end,
    provenance: row.provenance,
    degraded: row.degraded,
    version: row.version,
=======
import {
  ClientAnswerConflictError,
  InvalidClientAnswerError,
  getClarifyQuestionsBySlug,
  submitClientAnswersBySlug,
} from "../db/workspaceRepo";

export const clarifyRouter = Router();

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function parseAnswers(
  input: unknown,
):
  | {
      success: true;
      answers: Array<{
        itemId: string;
        value: string;
      }>;
    }
  | {
      success: false;
      error: string;
    } {
  if (
    !input ||
    typeof input !== "object" ||
    !Array.isArray((input as { answers?: unknown }).answers)
  ) {
    return {
      success: false,
      error: "answers must be a non-empty array.",
    };
  }

  const rawAnswers = (input as { answers: unknown[] }).answers;

  if (rawAnswers.length === 0 || rawAnswers.length > 10) {
    return {
      success: false,
      error: "answers must contain between 1 and 10 answers.",
    };
  }

  const itemIds = new Set<string>();
  const answers: Array<{
    itemId: string;
    value: string;
  }> = [];

  for (const answer of rawAnswers) {
    if (!answer || typeof answer !== "object") {
      return {
        success: false,
        error: "Each answer must be an object.",
      };
    }

    const itemId = (answer as { itemId?: unknown }).itemId;
    const value = (answer as { value?: unknown }).value;

    if (!isUuid(itemId)) {
      return {
        success: false,
        error: "Each answer must include a valid itemId.",
      };
    }

    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.trim().length > 2_000
    ) {
      return {
        success: false,
        error: "Each answer value must be 1 to 2000 characters.",
      };
    }

    if (itemIds.has(itemId)) {
      return {
        success: false,
        error: "Each item can be answered only once per submission.",
      };
    }

    itemIds.add(itemId);
    answers.push({
      itemId,
      value: value.trim(),
    });
  }

  return {
    success: true,
    answers,
>>>>>>> upstream/main
  };
}

clarifyRouter.get("/:slug", async (req, res) => {
<<<<<<< HEAD
  const found = await query<{ id: string }>(
    "SELECT id FROM workspaces WHERE client_slug = $1",
    [req.params.slug],
  );
  const workspaceId = found.rows[0]?.id;

  if (!workspaceId) {
    res.status(404).json({ error: "Clarification link not found." });
    return;
  }

  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) {
    res.status(404).json({ error: "Clarification link not found." });
    return;
  }

  const questions = getOpenQuestions(workspace.items).map((question) => ({
    itemId: question.itemId,
    category: question.category,
    bucket: question.bucket,
    question: question.question,
    priority: question.priority,
    optionGuide: question.optionGuide,
  }));

  res.json({
    workspaceName: workspace.workspace.name,
    questions,
  });
});

clarifyRouter.post("/:slug", async (req, res) => {
  const parsed = SubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "answers must contain itemId and a string or null value.",
=======
  const questions = await getClarifyQuestionsBySlug(req.params.slug);

  if (!questions) {
    res.status(404).json({
      error: "Clarification link not found.",
    });
    return;
  }

  res.json({ questions });
});

clarifyRouter.post("/:slug", async (req, res) => {
  const parsedAnswers = parseAnswers(req.body);

  if (!parsedAnswers.success) {
    res.status(400).json({
      error: parsedAnswers.error,
>>>>>>> upstream/main
    });
    return;
  }

<<<<<<< HEAD
  const { answers } = parsed.data;
  const answerIds = answers.map((answer) => answer.itemId);
  if (new Set(answerIds).size !== answerIds.length) {
    res.status(400).json({ error: "Each open question can be answered once." });
    return;
  }

  const result = await withTransaction(async (client) => {
    const workspaceResult = await client.query<{ id: string }>(
      "SELECT id FROM workspaces WHERE client_slug = $1 FOR UPDATE",
      [req.params.slug],
    );
    const workspaceId = workspaceResult.rows[0]?.id;
    if (!workspaceId) {
      return { status: "not_found" as const };
    }

    const itemResult = await client.query<ClarifyItemRow>(
      `
        SELECT
          id, category, label, bucket, value, quote,
          quote_start, quote_end, provenance, degraded, version
        FROM workspace_items
        WHERE workspace_id = $1
        ORDER BY array_position($2::text[], category)
        FOR UPDATE
      `,
      [workspaceId, STANDARD_DECISIONS],
    );
    const items = itemResult.rows.map(toItem);
    const unresolved = items.filter(
      (item) => item.bucket === "unclear" || item.bucket === "missing",
    );
    const unresolvedById = new Map(
      unresolved.map((item) => [item.id, item]),
    );

    if (answers.some((answer) => !unresolvedById.has(answer.itemId))) {
      return { status: "invalid_answers" as const };
    }

    for (const answer of answers) {
      const value = answer.value?.trim() || null;
      if (!value) {
        continue;
      }

      const before = unresolvedById.get(answer.itemId)!;
      const after: BriefItem = ItemSchema.parse({
        ...before,
        bucket: "confirmed",
        value,
        quote: null,
        quoteStart: null,
        quoteEnd: null,
        provenance: "client_form",
        degraded: false,
        version: before.version + 1,
      });

      await client.query(
        `
          UPDATE workspace_items
          SET
            bucket = $1,
            value = $2,
            quote = NULL,
            quote_start = NULL,
            quote_end = NULL,
            provenance = 'client_form',
            degraded = FALSE,
            version = $3
          WHERE id = $4 AND workspace_id = $5
        `,
        [after.bucket, after.value, after.version, after.id, workspaceId],
      );
      await client.query(
        `
          INSERT INTO client_responses (workspace_id, item_id, answer)
          VALUES ($1, $2, $3)
          ON CONFLICT (workspace_id, item_id)
          DO UPDATE SET answer = EXCLUDED.answer, submitted_at = NOW()
        `,
        [workspaceId, after.id, value],
      );
      await client.query(
        `
          INSERT INTO audit_events (
            workspace_id, item_id, actor, action, before_state, after_state
          )
          VALUES ($1, $2, 'client', 'client_answered', $3::jsonb, $4::jsonb)
        `,
        [workspaceId, after.id, JSON.stringify(before), JSON.stringify(after)],
      );
      unresolvedById.set(after.id, after);
    }

    const finalItemsResult = await client.query<ClarifyItemRow>(
      `
        SELECT
          id, category, label, bucket, value, quote,
          quote_start, quote_end, provenance, degraded, version
        FROM workspace_items
        WHERE workspace_id = $1
        ORDER BY array_position($2::text[], category)
      `,
      [workspaceId, STANDARD_DECISIONS],
    );
    const finalItems = finalItemsResult.rows.map(toItem);

    await client.query(
      "UPDATE workspaces SET updated_at = NOW() WHERE id = $1",
      [workspaceId],
    );
    await client.query(
      `
        INSERT INTO snapshots (workspace_id, reason, content)
        VALUES ($1, 'client_submit', $2::jsonb)
      `,
      [workspaceId, JSON.stringify({ items: finalItems })],
    );

    return { status: "submitted" as const };
  });

  if (result.status === "not_found") {
    res.status(404).json({ error: "Clarification link not found." });
    return;
  }
  if (result.status === "invalid_answers") {
    res.status(400).json({
      error: "Answers must only include currently open questions.",
    });
    return;
  }

  res.json({ submittedAt: new Date().toISOString() });
});
=======
  try {
    const result = await submitClientAnswersBySlug(
      req.params.slug,
      parsedAnswers.answers,
      {
        writeSnapshots: process.env.SNAPSHOTS_ENABLED !== "false",
      },
    );

    if (!result) {
      res.status(404).json({
        error: "Clarification link not found.",
      });
      return;
    }

    res.json(result);
  } catch (error) {
    if (error instanceof ClientAnswerConflictError) {
      res.status(409).json({
        error: error.message,
      });
      return;
    }

    if (error instanceof InvalidClientAnswerError) {
      res.status(400).json({
        error: error.message,
      });
      return;
    }

    res.status(500).json({
      error: "Could not save clarification answers.",
    });
  }
});
>>>>>>> upstream/main
