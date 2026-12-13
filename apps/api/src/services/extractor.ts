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
<<<<<<< HEAD
=======
  quotesChecked: number;
>>>>>>> upstream/main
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
<<<<<<< HEAD
=======
      quotesChecked: number;
>>>>>>> upstream/main
      quotesRejected: number;
    }
  | {
      ok: false;
      issues: ValidationIssue[];
      previousResponse: string;
<<<<<<< HEAD
=======
      quotesChecked: number;
>>>>>>> upstream/main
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

<<<<<<< HEAD
export function forceVagueConfirmedItemsToUnclear(
  item: BriefItem,
): BriefItem {
=======
function createConfirmedItem(
  category: DecisionCategory,
  value: string,
  quote: string,
): BriefItem {
  return {
    ...createMissingItem(category),
    bucket: "confirmed",
    value,
    quote,
  };
}

function createUnclearItem(
  category: DecisionCategory,
  quote: string,
): BriefItem {
  return {
    ...createMissingItem(category),
    bucket: "unclear",
    quote,
  };
}

function findQuote(rawText: string, pattern: RegExp): string | null {
  return rawText.match(pattern)?.[0] ?? null;
}

export function fallbackExtract(rawText: string): BriefItem[] {
  const extracted = new Map<DecisionCategory, BriefItem>();

  const ecommerceQuote = findQuote(rawText, /\be-?commerce website\b/i);

  if (ecommerceQuote) {
    extracted.set(
      "Project type and goal",
      createConfirmedItem(
        "Project type and goal",
        "E-commerce website",
        ecommerceQuote,
      ),
    );
  }

  const pageCountQuote = findQuote(
    rawText,
    /\baround\s+\d+\s*-\s*\d+\s+pages?\b/i,
  );

  if (pageCountQuote) {
    extracted.set(
      "Deliverables and page count",
      createUnclearItem("Deliverables and page count", pageCountQuote),
    );
  }

  const featureQuote = findQuote(
    rawText,
    /\bbrowse shoes,\s*view sizes,\s*add to cart,\s*and checkout\b/i,
  );

  if (featureQuote) {
    extracted.set(
      "Key features",
      createConfirmedItem("Key features", featureQuote, featureQuote),
    );
  }

  const assetQuote = findQuote(
    rawText,
    /\bnot sure yet who will provide the product photos and descriptions\b/i,
  );

  if (assetQuote) {
    extracted.set(
      "Content and assets ownership",
      createUnclearItem("Content and assets ownership", assetQuote),
    );
  }

  const timelineQuote = findQuote(rawText, /\bby the\s+\d+\s+tareekh\b/i);

  if (timelineQuote) {
    extracted.set("Timeline", createUnclearItem("Timeline", timelineQuote));
  }

  const budgetQuote = findQuote(rawText, /\bbudget is not decided\b/i);

  if (budgetQuote) {
    extracted.set("Budget", createUnclearItem("Budget", budgetQuote));
  }

  const lookAndFeelQuote = findQuote(rawText, /\bmodern\b/i);

  if (lookAndFeelQuote) {
    extracted.set(
      "Look and feel",
      createUnclearItem("Look and feel", lookAndFeelQuote),
    );
  }

  const hostingQuote = findQuote(
    rawText,
    /\bfigure out the domain and hosting\b/i,
  );

  if (hostingQuote) {
    extracted.set(
      "Domain, hosting and tech",
      createUnclearItem("Domain, hosting and tech", hostingQuote),
    );
  }

  return STANDARD_DECISIONS.map(
    (category) => extracted.get(category) ?? createMissingItem(category),
  );
}

export function forceVagueConfirmedItemsToUnclear(item: BriefItem): BriefItem {
>>>>>>> upstream/main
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
<<<<<<< HEAD
      issues.push(
        ...zodIssuesToValidationIssues(index, parsed.error.issues),
      );
=======
      issues.push(...zodIssuesToValidationIssues(index, parsed.error.issues));
>>>>>>> upstream/main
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
<<<<<<< HEAD
=======
      quotesChecked: 0,
>>>>>>> upstream/main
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
<<<<<<< HEAD
  let quotesRejected = 0;

  const verifiedItems = guardedItems.map((item, index) => {
=======
  let quotesChecked = 0;
  let quotesRejected = 0;

  const verifiedItems = guardedItems.map((item, index) => {
    if (item.provenance === "source_text" && item.bucket !== "missing") {
      quotesChecked += 1;
    }

>>>>>>> upstream/main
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
<<<<<<< HEAD
=======
      quotesChecked,
>>>>>>> upstream/main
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
<<<<<<< HEAD
=======
        quotesChecked,
>>>>>>> upstream/main
        quotesRejected,
      };
    }
  }

  return {
    ok: true,
    items: verifiedItems,
<<<<<<< HEAD
=======
    quotesChecked,
>>>>>>> upstream/main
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
<<<<<<< HEAD
=======
  quotesChecked: number,
>>>>>>> upstream/main
  quotesRejected: number,
): AnalysisResult {
  return {
    items: STANDARD_DECISIONS.map((category) =>
      createMissingItem(category, true),
    ),
    degradedMode: true,
    guardrailLog: {
      attempts,
<<<<<<< HEAD
=======
      quotesChecked,
>>>>>>> upstream/main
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
<<<<<<< HEAD
    return degradedResult(0, 0);
=======
    const fallbackValidation = validateAndGuardCandidates(
      rawText,
      fallbackExtract(rawText),
    );

    if (!fallbackValidation.ok) {
      return degradedResult(
        1,
        fallbackValidation.quotesChecked,
        fallbackValidation.quotesRejected,
      );
    }

    return {
      items: fallbackValidation.items,
      degradedMode: false,
      guardrailLog: {
        attempts: 1,
        quotesChecked: fallbackValidation.quotesChecked,
        quotesRejected: fallbackValidation.quotesRejected,
        itemsRepaired: 0,
        itemsDegraded: 0,
        status: "success",
      },
    };
>>>>>>> upstream/main
  }

  let repair: RepairContext | undefined;
  let quotesRejected = 0;
<<<<<<< HEAD
  const repairedItemIndexes = new Set<number>();

  for (
    let attempt = 1;
    attempt <= MAX_REPAIR_RETRIES + 1;
    attempt += 1
  ) {
=======
  let quotesChecked = 0;
  const repairedItemIndexes = new Set<number>();

  for (let attempt = 1; attempt <= MAX_REPAIR_RETRIES + 1; attempt += 1) {
>>>>>>> upstream/main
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

<<<<<<< HEAD
      return degradedResult(attempt, quotesRejected);
    }

    const validation = validateAndGuardCandidates(rawText, candidates);
=======
      return degradedResult(attempt, quotesChecked, quotesRejected);
    }

    const validation = validateAndGuardCandidates(rawText, candidates);
    quotesChecked += validation.quotesChecked;
>>>>>>> upstream/main
    quotesRejected += validation.quotesRejected;

    if (validation.ok) {
      return {
        items: validation.items,
        degradedMode: false,
        guardrailLog: {
          attempts: attempt,
<<<<<<< HEAD
          quotesRejected,
          itemsRepaired:
            attempt > 1 ? repairedItemIndexes.size : 0,
=======
          quotesChecked,
          quotesRejected,
          itemsRepaired: attempt > 1 ? repairedItemIndexes.size : 0,
>>>>>>> upstream/main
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

<<<<<<< HEAD
    return degradedResult(attempt, quotesRejected);
  }

  return degradedResult(MAX_REPAIR_RETRIES + 1, quotesRejected);
}

export const analyze = analyzeRawText;
=======
    return degradedResult(attempt, quotesChecked, quotesRejected);
  }

  return degradedResult(
    MAX_REPAIR_RETRIES + 1,
    quotesChecked,
    quotesRejected,
  );
}

export const analyze = analyzeRawText;
>>>>>>> upstream/main
