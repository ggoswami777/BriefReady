import "dotenv/config";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import {
  STANDARD_DECISIONS,
  type DecisionCategory,
} from "@briefready/schema";
import {
  createConfiguredExtractionClient,
  GroqExtractionClient,
} from "../llm/groqClient";
import { analyze } from "../services/extractor";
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

function safeRate(
  numerator: number,
  denominator: number,
): number | null {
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
  return GoldenSetSchema.parse(JSON.parse(raw));
}

async function evaluateCase(
  goldenCase: GoldenCase,
  client: GroqExtractionClient,
) {
  const analysis = await analyze(goldenCase.rawText, client);

  let finalQuoteChecks = 0;
  let rejectedFinalQuotes = 0;
  let bucketMatches = 0;
  let expectedMissing = 0;
  let recoveredMissing = 0;

  const itemByCategory = new Map(
    analysis.items.map((item) => [item.category, item]),
  );

  const categoryResults = STANDARD_DECISIONS.map((category) => {
    const expected = goldenCase.expected[category];
    const actual = itemByCategory.get(category);

    if (!actual) {
      throw new Error(`analyze() omitted category: ${category}.`);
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
      finalQuoteChecks += 1;

      if (verifySourceQuote(goldenCase.rawText, actual).quoteRejected) {
        rejectedFinalQuotes += 1;
      }
    }

    return {
      category,
      expectedBucket: expected.bucket,
      actualBucket: actual.bucket,
      expectedValue: expected.value,
      actualValue: actual.value,
      expectedQuote: expected.quote,
      actualQuote: actual.quote,
      bucketMatch: actual.bucket === expected.bucket,
    };
  });

  return {
    id: goldenCase.id,
    language: goldenCase.language,
    kind: goldenCase.kind,
    degradedMode: analysis.degradedMode,
    guardrailLog: analysis.guardrailLog,
    categoryResults,
    metrics: {
      bucketMatches,
      categoryCount: STANDARD_DECISIONS.length,
      expectedMissing,
      recoveredMissing,
      finalQuoteChecks,
      rejectedFinalQuotes,
    },
  };
}

function createMarkdownReport(
  evaluatedAt: string,
  result: {
    goldenSetVersion: number;
    casesAttempted: number;
    casesCompleted: number;
    casesFailed: number;
    metrics: {
      bucketMatchRatePercent: number | null;
      missingRecallPercent: number | null;
      ungroundedQuoteRateBeforeRepairPercent: number | null;
      ungroundedQuoteRateAfterRepairPercent: number | null;
      quotesCheckedBeforeRepair: number;
      quotesRejectedBeforeRepair: number;
      quotesCheckedAfterRepair: number;
      quotesRejectedAfterRepair: number;
    };
  },
): string {
  return `# Evaluation Results

## Prompt v2 / G6 analysis pipeline

- Evaluated at: ${evaluatedAt}
- Golden-set version: ${result.goldenSetVersion}
- Cases attempted: ${result.casesAttempted}
- Cases completed: ${result.casesCompleted}
- Cases failed: ${result.casesFailed}
- Bucket-match rate: ${result.metrics.bucketMatchRatePercent ?? "n/a"}%
- Missing recall: ${result.metrics.missingRecallPercent ?? "n/a"}%
- Ungrounded-quote rate before repair: ${result.metrics.ungroundedQuoteRateBeforeRepairPercent ?? "n/a"}% (${result.metrics.quotesRejectedBeforeRepair}/${result.metrics.quotesCheckedBeforeRepair})
- Ungrounded-quote rate after repair/degradation: ${result.metrics.ungroundedQuoteRateAfterRepairPercent ?? "n/a"}% (${result.metrics.quotesRejectedAfterRepair}/${result.metrics.quotesCheckedAfterRepair})

The before-repair rate measures invalid source quotes returned by the model across all analysis attempts. The after-repair/degradation rate measures the final items returned by analyze(). A final rate of 0% means every remaining displayed source quote passed exact source verification; rejected quotes are degraded to missing instead of being shown as unclear.`;
}

async function run(): Promise<void> {
  const goldenSet = await readGoldenSet();

  const configuredClient = createConfiguredExtractionClient();

  if (!configuredClient) {
    throw new Error(
      "Missing GROQ_API_KEY or LLM_API_KEY. P6 evaluation requires a real configured LLM client.",
    );
  }

  if (!(configuredClient instanceof GroqExtractionClient)) {
    throw new Error(
      "P6 evaluation requires the configured GroqExtractionClient.",
    );
  }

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
      results.push(await evaluateCase(goldenCase, configuredClient));
    } catch (error) {
      results.push({
        id: goldenCase.id,
        language: goldenCase.language,
        kind: goldenCase.kind,
        error:
          error instanceof Error
            ? error.message
            : "Unknown evaluation failure.",
      });
    }
  }

  const completedResults = results.filter(
    (
      result,
    ): result is Exclude<
      (typeof results)[number],
      { error: string }
    > => !("error" in result),
  );

  const failedCases = results.filter(
    (result) => "error" in result,
  ).length;

  const totals = completedResults.reduce(
    (current, result) => ({
      bucketMatches:
        current.bucketMatches + result.metrics.bucketMatches,
      categoryCount:
        current.categoryCount + result.metrics.categoryCount,
      expectedMissing:
        current.expectedMissing + result.metrics.expectedMissing,
      recoveredMissing:
        current.recoveredMissing + result.metrics.recoveredMissing,
      quotesCheckedBeforeRepair:
        current.quotesCheckedBeforeRepair +
        result.guardrailLog.quotesChecked,
      quotesRejectedBeforeRepair:
        current.quotesRejectedBeforeRepair +
        result.guardrailLog.quotesRejected,
      quotesCheckedAfterRepair:
        current.quotesCheckedAfterRepair +
        result.metrics.finalQuoteChecks,
      quotesRejectedAfterRepair:
        current.quotesRejectedAfterRepair +
        result.metrics.rejectedFinalQuotes,
    }),
    {
      bucketMatches: 0,
      categoryCount: 0,
      expectedMissing: 0,
      recoveredMissing: 0,
      quotesCheckedBeforeRepair: 0,
      quotesRejectedBeforeRepair: 0,
      quotesCheckedAfterRepair: 0,
      quotesRejectedAfterRepair: 0,
    },
  );

  const metrics = {
    bucketMatchRatePercent: safeRate(
      totals.bucketMatches,
      totals.categoryCount,
    ),
    missingRecallPercent: safeRate(
      totals.recoveredMissing,
      totals.expectedMissing,
    ),
    ungroundedQuoteRateBeforeRepairPercent: safeRate(
      totals.quotesRejectedBeforeRepair,
      totals.quotesCheckedBeforeRepair,
    ),
    ungroundedQuoteRateAfterRepairPercent: safeRate(
      totals.quotesRejectedAfterRepair,
      totals.quotesCheckedAfterRepair,
    ),
    quotesCheckedBeforeRepair: totals.quotesCheckedBeforeRepair,
    quotesRejectedBeforeRepair: totals.quotesRejectedBeforeRepair,
    quotesCheckedAfterRepair: totals.quotesCheckedAfterRepair,
    quotesRejectedAfterRepair: totals.quotesRejectedAfterRepair,
  };

  const report = {
    goldenSetVersion: goldenSet.version,
    casesAttempted: goldenSet.cases.length,
    casesCompleted: completedResults.length,
    casesFailed: failedCases,
    metrics,
    results,
  };

  console.log(
    JSON.stringify(
      {
        ...report,
        markdown: createMarkdownReport(
          new Date().toISOString(),
          report,
        ),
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
    error instanceof Error
      ? error.message
      : "Unknown evaluation failure.";

  console.error(`Golden-set evaluation failed: ${message}`);
  process.exitCode = 1;
});