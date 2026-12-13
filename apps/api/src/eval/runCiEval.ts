import "dotenv/config";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import {
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
import type { LLMClient } from "../llm/client";
import { FakeLLMClient } from "../llm/fakeClient";
import { createConfiguredExtractionClient } from "../llm/groqClient";
import { analyzeRawText } from "../services/extractor";
import { verifySourceQuote } from "../services/quoteVerifier";

const ExpectedItemSchema = z.object({
  bucket: z.enum(["confirmed", "unclear", "missing"]),
  value: z.string().nullable(),
  quote: z.string().nullable(),
});

const ExpectedLabelsSchema = z.object(
  Object.fromEntries(
    STANDARD_DECISIONS.map((category) => [
      category,
      ExpectedItemSchema,
    ]),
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

type CaseMetrics = {
  id: string;
  language: string;
  kind: "standard" | "adversarial";
  bucketMatches: number;
  categoryCount: number;
  expectedMissing: number;
  recoveredMissing: number;
  quoteChecksBeforeRepair: number;
  rejectedQuotesBeforeRepair: number;
  quoteChecksAfterRepair: number;
  rejectedQuotesAfterRepair: number;
  degradedMode: boolean;
};

function safeRate(
  numerator: number,
  denominator: number,
): number | null {
  if (denominator === 0) {
    return null;
  }

  return Number(((numerator / denominator) * 100).toFixed(2));
}

function createExpectedItems(
  goldenCase: GoldenCase,
): BriefItem[] {
  return STANDARD_DECISIONS.map((category) => {
    const expected = goldenCase.expected[category];

    return {
      id: randomUUID(),
      category,
      label: category,
      bucket: expected.bucket,
      value: expected.value,
      quote: expected.quote,
      quoteStart: null,
      quoteEnd: null,
      provenance: "source_text",
      degraded: false,
      version: 1,
    };
  });
}

async function readGoldenSet() {
  const filePath = join(
    __dirname,
    "../../../../eval/golden-set.json",
  );

  const source = await readFile(filePath, "utf8");
  const goldenSet = GoldenSetSchema.parse(JSON.parse(source));

  const englishCount = goldenSet.cases.filter(
    (goldenCase) =>
      goldenCase.kind === "standard" &&
      goldenCase.language === "English",
  ).length;

  const hinglishCount = goldenSet.cases.filter(
    (goldenCase) =>
      goldenCase.kind === "standard" &&
      goldenCase.language === "Hinglish",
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
      "Golden set must contain 15 cases: 6 English, 6 Hinglish, and 3 adversarial.",
    );
  }

  return goldenSet;
}

function createCapturingClient(
  client: LLMClient,
  onInitialItems: (items: BriefItem[]) => void,
): LLMClient {
  return {
    async extract(request) {
      const items = await client.extract(request);

      if (typeof request === "string" || !request.repair) {
        onInitialItems(items);
      }

      return items;
    },
  };
}

async function evaluateCase(
  goldenCase: GoldenCase,
  client: LLMClient,
): Promise<CaseMetrics> {
  let initialItems: BriefItem[] = [];

  const analysis = await analyzeRawText(
    goldenCase.rawText,
    createCapturingClient(client, (items) => {
      initialItems = items;
    }),
  );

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

  let bucketMatches = 0;
  let expectedMissing = 0;
  let recoveredMissing = 0;
  let quoteChecksAfterRepair = 0;
  let rejectedQuotesAfterRepair = 0;

  for (const category of STANDARD_DECISIONS) {
    const expected = goldenCase.expected[category];
    const actual = analysis.items.find(
      (item) => item.category === category,
    );

    if (!actual) {
      throw new Error(
        `${goldenCase.id}: analyze() omitted ${category}.`,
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
  }

  return {
    id: goldenCase.id,
    language: goldenCase.language,
    kind: goldenCase.kind,
    bucketMatches,
    categoryCount: STANDARD_DECISIONS.length,
    expectedMissing,
    recoveredMissing,
    quoteChecksBeforeRepair,
    rejectedQuotesBeforeRepair,
    quoteChecksAfterRepair,
    rejectedQuotesAfterRepair,
    degradedMode: analysis.degradedMode,
  };
}

async function run(): Promise<void> {
  const liveMode = process.argv.includes("--live");
  const goldenSet = await readGoldenSet();

  const results: CaseMetrics[] = [];

  for (const goldenCase of goldenSet.cases) {
    const client = liveMode
      ? createConfiguredExtractionClient()
      : new FakeLLMClient([
          createExpectedItems(goldenCase),
        ]);

    if (!client) {
      throw new Error(
        "Live evaluation requires GROQ_API_KEY or LLM_API_KEY.",
      );
    }

    results.push(await evaluateCase(goldenCase, client));
  }

  const totals = results.reduce(
    (current, result) => ({
      bucketMatches:
        current.bucketMatches + result.bucketMatches,
      categoryCount:
        current.categoryCount + result.categoryCount,
      expectedMissing:
        current.expectedMissing + result.expectedMissing,
      recoveredMissing:
        current.recoveredMissing + result.recoveredMissing,
      quoteChecksBeforeRepair:
        current.quoteChecksBeforeRepair +
        result.quoteChecksBeforeRepair,
      rejectedQuotesBeforeRepair:
        current.rejectedQuotesBeforeRepair +
        result.rejectedQuotesBeforeRepair,
      quoteChecksAfterRepair:
        current.quoteChecksAfterRepair +
        result.quoteChecksAfterRepair,
      rejectedQuotesAfterRepair:
        current.rejectedQuotesAfterRepair +
        result.rejectedQuotesAfterRepair,
      degradedCases:
        current.degradedCases + (result.degradedMode ? 1 : 0),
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
      degradedCases: 0,
    },
  );

  const output = {
    mode: liveMode ? "live" : "fake-ci",
    goldenSetVersion: goldenSet.version,
    casesAttempted: goldenSet.cases.length,
    casesCompleted: results.length,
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
      ),
      quoteChecksBeforeRepair: totals.quoteChecksBeforeRepair,
      rejectedQuotesBeforeRepair:
        totals.rejectedQuotesBeforeRepair,
      quoteChecksAfterRepair: totals.quoteChecksAfterRepair,
      rejectedQuotesAfterRepair:
        totals.rejectedQuotesAfterRepair,
      degradedCases: totals.degradedCases,
    },
    cases: results.map((result) => ({
      id: result.id,
      language: result.language,
      kind: result.kind,
      bucketMatches: result.bucketMatches,
      categoryCount: result.categoryCount,
      degradedMode: result.degradedMode,
    })),
  };

  console.log(JSON.stringify(output, null, 2));

  if (
    totals.degradedCases > 0 ||
    totals.rejectedQuotesAfterRepair > 0
  ) {
    process.exitCode = 1;
  }
}

run().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown evaluation failure.";

  console.error(
    JSON.stringify({
      mode: process.argv.includes("--live") ? "live" : "fake-ci",
      passed: false,
      error: message,
    }),
  );

  process.exitCode = 1;
});