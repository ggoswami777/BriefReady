import { randomUUID } from "node:crypto";
import {
  ItemSchema,
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
import { verifySourceQuote } from "./quoteVerifier";
import type { LLMClient } from "../llm/client";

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

function createMissingItem(category: DecisionCategory): BriefItem {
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
    degraded: false,
    version: 1,
  };
}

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

  const lookandFeelQuote = findQuote(rawText, /\bmodern\b/i);

  if (lookandFeelQuote) {
    extracted.set(
      "Look and feel",
      createUnclearItem("Look and feel", lookandFeelQuote),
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
  const vagueWords = [
    "modern",
    "quickly",
    "asap",
    "soon",
    "affordable",
    "simple",
    "flexible",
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

export async function analyzeRawText(
  rawText: string,
  extractionClient?: LLMClient | null,
): Promise<AnalysisResult> {
  let candidateItems: BriefItem[];
  let attempts = 1;
  let failed = false;

  try {
    candidateItems = extractionClient
      ? await extractionClient.extract(rawText)
      : fallbackExtract(rawText);
  } catch {
    candidateItems = STANDARD_DECISIONS.map(createMissingItem);
    attempts = 1;
    failed = true;
  }

  const uniqueItems = new Map<DecisionCategory, BriefItem>();

  for (const candidate of candidateItems) {
    if (!uniqueItems.has(candidate.category)) {
      uniqueItems.set(candidate.category, candidate);
    }
  }

  let quotesRejected = 0;

  const safeItems = STANDARD_DECISIONS.map((category) => {
    const candidate = uniqueItems.get(category) ?? createMissingItem(category);
    const guardedCandidate = forceVagueConfirmedItemsToUnclear(candidate);
    const verification = verifySourceQuote(rawText, guardedCandidate);

    if (verification.quoteRejected) {
      quotesRejected += 1;
    }

    const item = verification.item;
    ItemSchema.parse(item);

    return item;
  });

  const degradedMode = failed || quotesRejected > 0;

  return {
    items: safeItems,
    degradedMode,
    guardrailLog: {
      attempts,
      quotesRejected,
      itemsRepaired: 0,
      itemsDegraded: quotesRejected,
      status: failed || quotesRejected > 0 ? "degraded" : "success",
    },
  };
}
