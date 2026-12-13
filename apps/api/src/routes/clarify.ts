import { Router } from "express";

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

function parseAnswers(input: unknown):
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
      value !== null &&
      (typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > 2_000)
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
      value: typeof value === "string" ? value.trim() : "Not sure yet",
    });
  }

  return {
    success: true,
    answers,
  };
}

clarifyRouter.get("/:slug", async (req, res) => {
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
    });
    return;
  }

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
