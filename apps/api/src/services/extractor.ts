import { randomUUID } from "node:crypto";
import {
  ItemSchema,
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
import {
  LLMValidationError,
  type LLMClient,
  type RepairContext,
  type ValidationIssue,
} from "../llm/client";
import { verifySourceQuote } from "./quoteVerifier";

const MAX_REPAIR_RETRIES = 2;

export type GuardrailLog = {
  attempts: number;
  quotesRejected: number;
  itemsRepaired: number;
  itemsDegraded: number;
  status: "success" | "degraded" | "failed";
};

export type AnalysisResult = {
  items: BriefItem[];
  guardrailLog: GuardrailLog;
  degradedMode: boolean;
};

type ValidatedCandidates =
  | {
      ok: true;
      items: BriefItem[];
      quotesRejected: number;
    }
  | {
      ok: false;
      issues: ValidationIssue[];
      previousResponse: string;
      quotesRejected: number;
    };

function createMissingItem(
  category: DecisionCategory,
  degraded = false,
): BriefItem {
  return {
    id: randomUUID(),
    category,
    label: category,
    bucket: "missing",
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    provenance: "source_text",
    degraded,
    version: 1,
  };
}

export function forceVagueConfirmedItemsToUnclear(
  item: BriefItem,
): BriefItem {
  const vagueWords = [
    "modern",
    "quickly",
    "asap",
    "soon",
    "affordable",
    "simple",
    "flexible",
    "around",
    "approximately",
  ];

  const value = item.value?.toLowerCase() ?? "";
  const quote = item.quote?.toLowerCase() ?? "";

  const containsVagueWord = vagueWords.some(
    (word) => value.includes(word) || quote.includes(word),
  );

  const hasBareTareekhDeadline =
    item.category === "Timeline" &&
    /\b\d+\s+tareekh\b/i.test(item.quote ?? "") &&
    !/\b\d+\s+tareekh\s+\d{4}\b/i.test(item.quote ?? "");

  if (
    item.provenance === "source_text" &&
    item.bucket === "confirmed" &&
    (containsVagueWord || hasBareTareekhDeadline)
  ) {
    return {
      ...item,
      bucket: "unclear",
      value: null,
    };
  }

  return item;
}

function serializeForRepair(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return "The previous response could not be serialized.";
  }
}

function zodIssuesToValidationIssues(
  index: number,
  issues: Array<{ path: PropertyKey[]; message: string }>,
): ValidationIssue[] {
  return issues.map((issue) => ({
    path:
      issue.path.length > 0
        ? `items.${index}.${issue.path.join(".")}`
        : `items.${index}`,
    message: issue.message,
  }));
}

function validateAndGuardCandidates(
  rawText: string,
  candidates: BriefItem[],
): ValidatedCandidates {
  const itemsByCategory = new Map<DecisionCategory, BriefItem>();
  const issues: ValidationIssue[] = [];

  for (const [index, candidate] of candidates.entries()) {
    const parsed = ItemSchema.safeParse(candidate);

    if (!parsed.success) {
      issues.push(
        ...zodIssuesToValidationIssues(index, parsed.error.issues),
      );
      continue;
    }

    if (parsed.data.provenance !== "source_text") {
      issues.push({
        path: `items.${index}.provenance`,
        message: "LLM items must use source_text provenance",
      });
      continue;
    }

    if (itemsByCategory.has(parsed.data.category)) {
      issues.push({
        path: `items.${index}.category`,
        message: `duplicate category: ${parsed.data.category}`,
      });
      continue;
    }

    itemsByCategory.set(parsed.data.category, parsed.data);
  }

  if (issues.length > 0) {
    return {
      ok: false,
      issues,
      previousResponse: serializeForRepair(candidates),
      quotesRejected: 0,
    };
  }

  const coverageFilledItems = STANDARD_DECISIONS.map(
    (category) => itemsByCategory.get(category) ?? createMissingItem(category),
  );

  const guardedItems = coverageFilledItems.map(
    forceVagueConfirmedItemsToUnclear,
  );

  const quoteIssues: ValidationIssue[] = [];
  let quotesRejected = 0;

  const verifiedItems = guardedItems.map((item, index) => {
    const verification = verifySourceQuote(rawText, item);

    if (verification.quoteRejected) {
      quotesRejected += 1;
      quoteIssues.push({
        path: `items.${index}.quote`,
        message:
          "quote must be an exact contiguous substring of the client message",
      });
    }

    return verification.item;
  });

  if (quoteIssues.length > 0) {
    return {
      ok: false,
      issues: quoteIssues,
      previousResponse: serializeForRepair(candidates),
      quotesRejected,
    };
  }

  for (const [index, item] of verifiedItems.entries()) {
    const parsed = ItemSchema.safeParse(item);

    if (!parsed.success) {
      return {
        ok: false,
        issues: zodIssuesToValidationIssues(index, parsed.error.issues),
        previousResponse: serializeForRepair(candidates),
        quotesRejected,
      };
    }
  }

  return {
    ok: true,
    items: verifiedItems,
    quotesRejected,
  };
}

function countRepairableItems(
  issues: ValidationIssue[],
  affectedIndexes: Set<number>,
): void {
  for (const issue of issues) {
    const match = /^items\.(\d+)(?:\.|$)/u.exec(issue.path);

    if (match) {
      affectedIndexes.add(Number(match[1]));
    }
  }
}

function degradedResult(
  attempts: number,
  quotesRejected: number,
): AnalysisResult {
  return {
    items: STANDARD_DECISIONS.map((category) =>
      createMissingItem(category, true),
    ),
    degradedMode: true,
    guardrailLog: {
      attempts,
      quotesRejected,
      itemsRepaired: 0,
      itemsDegraded: STANDARD_DECISIONS.length,
      status: "degraded",
    },
  };
}

export async function analyzeRawText(
  rawText: string,
  extractionClient?: LLMClient | null,
): Promise<AnalysisResult> {
  if (!extractionClient) {
    return degradedResult(0, 0);
  }

  let repair: RepairContext | undefined;
  let quotesRejected = 0;
  const repairedItemIndexes = new Set<number>();

  for (
    let attempt = 1;
    attempt <= MAX_REPAIR_RETRIES + 1;
    attempt += 1
  ) {
    let candidates: BriefItem[];

    try {
      candidates = await extractionClient.extract({
        rawText,
        repair,
      });
    } catch (error) {
      if (error instanceof LLMValidationError) {
        countRepairableItems(error.issues, repairedItemIndexes);

        if (attempt <= MAX_REPAIR_RETRIES) {
          repair = {
            attempt,
            issues: error.issues,
            previousResponse: error.previousResponse,
          };
          continue;
        }
      }

      return degradedResult(attempt, quotesRejected);
    }

    const validation = validateAndGuardCandidates(rawText, candidates);
    quotesRejected += validation.quotesRejected;

    if (validation.ok) {
      return {
        items: validation.items,
        degradedMode: false,
        guardrailLog: {
          attempts: attempt,
          quotesRejected,
          itemsRepaired:
            attempt > 1 ? repairedItemIndexes.size : 0,
          itemsDegraded: 0,
          status: "success",
        },
      };
    }

    countRepairableItems(validation.issues, repairedItemIndexes);

    if (attempt <= MAX_REPAIR_RETRIES) {
      repair = {
        attempt,
        issues: validation.issues,
        previousResponse: validation.previousResponse,
      };
      continue;
    }

    return degradedResult(attempt, quotesRejected);
  }

  return degradedResult(MAX_REPAIR_RETRIES + 1, quotesRejected);
}

export const analyze = analyzeRawText;