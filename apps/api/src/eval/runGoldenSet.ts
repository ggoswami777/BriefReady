import "dotenv/config";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import {
  STANDARD_DECISIONS,
  type DecisionCategory,
  type BriefItem,
} from "@briefready/schema";
import type { LLMClient } from "../llm/client";
import {
  createConfiguredExtractionClient,
  GroqExtractionClient,
} from "../llm/groqClient";
import { analyzeRawText } from "../services/extractor";
import { verifySourceQuote } from "../services/quoteVerifier";

const ExpectedItemSchema = z.object({
  bucket: z.enum(["confirmed", "unclear", "missing"]),
  value: z.string().nullable(),
  quote: z.string().nullable(),
});

const ExpectedLabelsSchema = z.object(
  Object.fromEntries(
    STANDARD_DECISIONS.map((category) => [category, ExpectedItemSchema]),
  ) as Record<DecisionCategory, typeof ExpectedItemSchema>,
);

const GoldenCaseSchema = z.object({
  id: z.string().min(1),
  language: z.string().min(1),
  kind: z.enum(["standard", "adversarial"]),
  rawText: z.string().min(1),
  expected: ExpectedLabelsSchema,
});

const GoldenSetSchema = z.object({
  version: z.number().int().positive(),
  cases: z.array(GoldenCaseSchema).min(1),
});

type GoldenCase = z.infer<typeof GoldenCaseSchema>;

function safeRate(numerator: number, denominator: number): number | null {
  if (denominator === 0) {
    return null;
  }

  return Number(((numerator / denominator) * 100).toFixed(2));
}

async function readGoldenSet() {
  const filePath = join(
    __dirname,
    "../../../../eval/golden-set.json",
  );

  const raw = await readFile(filePath, "utf8");
  const goldenSet = GoldenSetSchema.parse(JSON.parse(raw));
  const englishCount = goldenSet.cases.filter(
    (goldenCase) =>
      goldenCase.kind === "standard" && goldenCase.language === "English",
  ).length;
  const hinglishCount = goldenSet.cases.filter(
    (goldenCase) =>
      goldenCase.kind === "standard" && goldenCase.language === "Hinglish",
  ).length;
  const adversarialCount = goldenSet.cases.filter(
    (goldenCase) => goldenCase.kind === "adversarial",
  ).length;

  if (
    goldenSet.cases.length !== 15 ||
    englishCount !== 6 ||
    hinglishCount !== 6 ||
    adversarialCount !== 3
  ) {
    throw new Error(
      "Round 2 golden set must contain 6 English, 6 Hinglish, and 3 adversarial cases.",
    );
  }

  return goldenSet;
}

async function evaluateCase(
  goldenCase: GoldenCase,
  client: LLMClient,
) {
  let initialItems: BriefItem[] = [];
  const capturingClient: LLMClient = {
    async extract(input) {
      const candidates = await client.extract(input);
      if (typeof input === "string" || !input.repair) {
        initialItems = candidates;
      }
      return candidates;
    },
  };
  const analysis = await analyzeRawText(goldenCase.rawText, capturingClient);

  let quoteChecksBeforeRepair = 0;
  let rejectedQuotesBeforeRepair = 0;

  for (const item of initialItems) {
    if (
      item.provenance === "source_text" &&
      item.bucket !== "missing"
    ) {
      quoteChecksBeforeRepair += 1;

      if (verifySourceQuote(goldenCase.rawText, item).quoteRejected) {
        rejectedQuotesBeforeRepair += 1;
      }
    }
  }

  const finalByCategory = new Map(
    analysis.items.map((item) => [item.category, item]),
  );

  let bucketMatches = 0;
  let expectedMissing = 0;
  let recoveredMissing = 0;
  let quoteChecksAfterRepair = 0;
  let rejectedQuotesAfterRepair = 0;

  const categoryResults = STANDARD_DECISIONS.map((category) => {
    const expected = goldenCase.expected[category];
    const actual = finalByCategory.get(category);

    if (!actual) {
      throw new Error(
        `Model output omitted category after validation: ${category}.`,
      );
    }

    if (actual.bucket === expected.bucket) {
      bucketMatches += 1;
    }

    if (expected.bucket === "missing") {
      expectedMissing += 1;

      if (actual.bucket === "missing") {
        recoveredMissing += 1;
      }
    }

    if (
      actual.provenance === "source_text" &&
      actual.bucket !== "missing"
    ) {
      quoteChecksAfterRepair += 1;

      if (verifySourceQuote(goldenCase.rawText, actual).quoteRejected) {
        rejectedQuotesAfterRepair += 1;
      }
    }

    return {
      category,
      expectedBucket: expected.bucket,
      actualBucket: actual.bucket,
      bucketMatch: actual.bucket === expected.bucket,
      expectedQuote: expected.quote,
      actualQuote: actual.quote,
      expectedValue: expected.value,
      actualValue: actual.value,
    };
  });

  return {
    id: goldenCase.id,
    language: goldenCase.language,
    kind: goldenCase.kind,
    categoryResults,
    metrics: {
      bucketMatches,
      categoryCount: STANDARD_DECISIONS.length,
      expectedMissing,
      recoveredMissing,
      quoteChecksBeforeRepair,
      rejectedQuotesBeforeRepair,
      quoteChecksAfterRepair,
      rejectedQuotesAfterRepair,
      attempts: analysis.guardrailLog.attempts,
      itemsRepaired: analysis.guardrailLog.itemsRepaired,
      itemsDegraded: analysis.guardrailLog.itemsDegraded,
      status: analysis.guardrailLog.status,
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function evaluateCaseWithRetry(
  goldenCase: GoldenCase,
  client: LLMClient,
  maxAttempts = 3,
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await evaluateCase(goldenCase, client);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      const isRetryable =
        message.includes("Rate limit reached") ||
        message.includes("timed out");
      if (!isRetryable || attempt === maxAttempts) {
        throw error;
      }

      const match = /try again in (\d+(?:\.\d+)?)s/i.exec(message);
      const waitMs = match ? Math.ceil(Number(match[1]) * 1000) + 500 : 5000;
      await sleep(waitMs);
    }
  }

  throw new Error("Exhausted evaluation retry attempts.");
}

async function run(): Promise<void> {
  const goldenSet = await readGoldenSet();

  const client =
    createConfiguredExtractionClient() ?? new GroqExtractionClient();

  type EvaluationResult =
    | Awaited<ReturnType<typeof evaluateCase>>
    | {
        id: GoldenCase["id"];
        language: GoldenCase["language"];
        kind: GoldenCase["kind"];
        error: string;
      };

  const results: EvaluationResult[] = [];

  for (const goldenCase of goldenSet.cases) {
    try {
      results.push(await evaluateCaseWithRetry(goldenCase, client));
    } catch (error) {
      results.push({
        id: goldenCase.id,
        language: goldenCase.language,
        kind: goldenCase.kind,
        error:
          error instanceof Error ? error.message : "Unknown evaluation error.",
      });
    }
  }

  const successfulResults = results.filter(
    (
      result,
    ): result is Exclude<(typeof results)[number], { error: string }> =>
      !("error" in result),
  );

  const failedCases = results.filter((result) => "error" in result).length;

  const totals = successfulResults.reduce(
    (current, result) => ({
      bucketMatches:
        current.bucketMatches + result.metrics.bucketMatches,
      categoryCount:
        current.categoryCount + result.metrics.categoryCount,
      expectedMissing:
        current.expectedMissing + result.metrics.expectedMissing,
      recoveredMissing:
        current.recoveredMissing + result.metrics.recoveredMissing,
      quoteChecksBeforeRepair:
        current.quoteChecksBeforeRepair +
        result.metrics.quoteChecksBeforeRepair,
      rejectedQuotesBeforeRepair:
        current.rejectedQuotesBeforeRepair +
        result.metrics.rejectedQuotesBeforeRepair,
      quoteChecksAfterRepair:
        current.quoteChecksAfterRepair +
        result.metrics.quoteChecksAfterRepair,
      rejectedQuotesAfterRepair:
        current.rejectedQuotesAfterRepair +
        result.metrics.rejectedQuotesAfterRepair,
    }),
    {
      bucketMatches: 0,
      categoryCount: 0,
      expectedMissing: 0,
      recoveredMissing: 0,
      quoteChecksBeforeRepair: 0,
      rejectedQuotesBeforeRepair: 0,
      quoteChecksAfterRepair: 0,
      rejectedQuotesAfterRepair: 0,
    },
  );

  console.log(
    JSON.stringify(
      {
        evaluatedAt: new Date().toISOString(),
        provider: "Groq",
        model: process.env.LLM_MODEL ?? "openai/gpt-oss-20b",
        goldenSetVersion: goldenSet.version,
        casesAttempted: goldenSet.cases.length,
        casesCompleted: successfulResults.length,
        casesFailed: failedCases,
        metrics: {
          bucketMatchRatePercent: safeRate(
            totals.bucketMatches,
            totals.categoryCount,
          ),
          missingRecallPercent: safeRate(
            totals.recoveredMissing,
            totals.expectedMissing,
          ),
          ungroundedQuoteRateBeforeRepairPercent: safeRate(
            totals.rejectedQuotesBeforeRepair,
            totals.quoteChecksBeforeRepair,
          ),
          ungroundedQuoteRateAfterRepairPercent: safeRate(
            totals.rejectedQuotesAfterRepair,
            totals.quoteChecksAfterRepair,
          )
        },
        results
      },
      null,
      2,
    ),
  );

  if (failedCases > 0) {
    process.exitCode = 1;
  }
}

run().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown evaluation failure.";

  console.error(`Golden-set evaluation failed: ${message}`);
  process.exitCode = 1;
});