import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import {
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
import { FakeLLMClient } from "../llm/fakeClient";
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
  language: z.enum(["English", "Hinglish"]),
  kind: z.enum(["standard", "adversarial"]),
  rawText: z.string().min(1),
  expected: ExpectedLabelsSchema,
});

const GoldenSetSchema = z.object({
  version: z.number().int().positive(),
  cases: z.array(GoldenCaseSchema).min(1),
});

type GoldenCase = z.infer<typeof GoldenCaseSchema>;

function expectedItems(goldenCase: GoldenCase): BriefItem[] {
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

  const content = await readFile(filePath, "utf8");
  const goldenSet = GoldenSetSchema.parse(JSON.parse(content));

  const english = goldenSet.cases.filter(
    (item) =>
      item.kind === "standard" &&
      item.language === "English",
  ).length;

  const hinglish = goldenSet.cases.filter(
    (item) =>
      item.kind === "standard" &&
      item.language === "Hinglish",
  ).length;

  const adversarial = goldenSet.cases.filter(
    (item) => item.kind === "adversarial",
  ).length;

  if (
    goldenSet.cases.length !== 15 ||
    english !== 6 ||
    hinglish !== 6 ||
    adversarial !== 3
  ) {
    throw new Error(
      "Golden set must contain 15 cases: 6 English, 6 Hinglish, and 3 adversarial.",
    );
  }

  return goldenSet;
}

async function run(): Promise<void> {
  const goldenSet = await readGoldenSet();

  let bucketChecks = 0;
  let bucketMatches = 0;
  let quoteChecks = 0;
  let quoteFailures = 0;
  let degradedCases = 0;
  const failures: string[] = [];

  for (const goldenCase of goldenSet.cases) {
    const fakeClient = new FakeLLMClient([
      expectedItems(goldenCase),
    ]);

    const analysis = await analyzeRawText(
      goldenCase.rawText,
      fakeClient,
    );

    if (analysis.degradedMode) {
      degradedCases += 1;
      failures.push(`${goldenCase.id}: unexpectedly degraded`);
      continue;
    }

    if (analysis.items.length !== STANDARD_DECISIONS.length) {
      failures.push(`${goldenCase.id}: did not return 10 decisions`);
      continue;
    }

    for (const category of STANDARD_DECISIONS) {
      const actual = analysis.items.find(
        (item) => item.category === category,
      );
      const expected = goldenCase.expected[category];

      bucketChecks += 1;

      if (actual?.bucket === expected.bucket) {
        bucketMatches += 1;
      } else {
        failures.push(
          `${goldenCase.id}: bucket mismatch for ${category}`,
        );
      }

      if (
        actual &&
        actual.provenance === "source_text" &&
        actual.bucket !== "missing"
      ) {
        quoteChecks += 1;

        if (verifySourceQuote(goldenCase.rawText, actual).quoteRejected) {
          quoteFailures += 1;
          failures.push(
            `${goldenCase.id}: ungrounded quote for ${category}`,
          );
        }
      }
    }
  }

  const output = {
    mode: "fake-ci",
    cases: goldenSet.cases.length,
    bucketChecks,
    bucketMatches,
    bucketMatchRatePercent: Number(
      ((bucketMatches / bucketChecks) * 100).toFixed(2),
    ),
    quoteChecks,
    quoteFailures,
    ungroundedQuoteRatePercent:
      quoteChecks === 0
        ? 0
        : Number(
            ((quoteFailures / quoteChecks) * 100).toFixed(2),
          ),
    degradedCases,
    passed: failures.length === 0,
    failures,
  };

  console.log(JSON.stringify(output, null, 2));

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

run().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown CI evaluation failure.";

  console.error(
    JSON.stringify({
      mode: "fake-ci",
      passed: false,
      error: message,
    }),
  );

  process.exitCode = 1;
});