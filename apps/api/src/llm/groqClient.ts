import { randomUUID } from "node:crypto";
import {
  ItemSchema,
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
import {
  LLM_EXTRACTION_JSON_SCHEMA,
  LlmExtractionResponseSchema,
  type LlmCandidateItem,
} from "./promptV1";
import {
  LLMConfigurationError,
  LLMResponseError,
  type LLMClient,
} from "./client";
import {
  buildExtractionUserPrompt,
  EXTRACTION_SYSTEM_PROMPT_V1,
} from "./promptV1";

const DEFAULT_MODEL = "openai/gpt-oss-20b";
const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_TIMEOUT_MS = 12_000;

type GroqCandidateItem = {
  category: DecisionCategory;
  bucket: "confirmed" | "unclear" | "missing";
  value: string | null;
  quote: string | null;
};

type GroqResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
};

function getApiKey(): string {
  const apiKey = process.env.GROQ_API_KEY ?? process.env.LLM_API_KEY;

  if (!apiKey?.trim()) {
    throw new LLMConfigurationError(
      "Missing GROQ_API_KEY or LLM_API_KEY. Add one to apps/api/.env.",
    );
  }

  return apiKey;
}

function validateCandidates(value: unknown): LlmCandidateItem[] {
  const parsed = LlmExtractionResponseSchema.safeParse(value);

  if (!parsed.success) {
    throw new LLMResponseError(
      `LLM response did not match the extraction schema: ${parsed.error.message}`,
    );
  }

  const categories = new Set<DecisionCategory>();

  for (const item of parsed.data.items) {
    if (categories.has(item.category)) {
      throw new LLMResponseError(
        `LLM response contains duplicate category: ${item.category}.`,
      );
    }

    categories.add(item.category);

    if (
      item.bucket === "confirmed" &&
      (!item.value?.trim() || !item.quote?.trim())
    ) {
      throw new LLMResponseError(
        `Confirmed item requires non-empty value and quote: ${item.category}.`,
      );
    }

    if (
      item.bucket === "unclear" &&
      (item.value !== null || !item.quote?.trim())
    ) {
      throw new LLMResponseError(
        `Unclear item requires null value and non-empty quote: ${item.category}.`,
      );
    }

    if (
      item.bucket === "missing" &&
      (item.value !== null || item.quote !== null)
    ) {
      throw new LLMResponseError(
        `Missing item requires null value and null quote: ${item.category}.`,
      );
    }
  }

  for (const category of STANDARD_DECISIONS) {
    if (!categories.has(category)) {
      throw new LLMResponseError(`LLM response omitted category: ${category}.`);
    }
  }

  return parsed.data.items;
}

export class GroqExtractionClient implements LLMClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(options?: {
    apiKey?: string;
    baseUrl?: string;
    model?: string;
    timeoutMs?: number;
  }) {
    this.apiKey = options?.apiKey ?? getApiKey();
    this.baseUrl =
      options?.baseUrl ?? process.env.LLM_BASE_URL ?? DEFAULT_BASE_URL;
    this.model = options?.model ?? process.env.LLM_MODEL ?? DEFAULT_MODEL;
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async extract(rawText: string): Promise<BriefItem[]> {
    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(this.timeoutMs),
      body: JSON.stringify({
        model: this.model,
        temperature: 0,
        reasoning_effort: "low",
        messages: [
          {
            role: "system",
            content: EXTRACTION_SYSTEM_PROMPT_V1,
          },
          {
            role: "user",
            content: buildExtractionUserPrompt(rawText),
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "briefready_extraction",
            strict: true,
            schema: LLM_EXTRACTION_JSON_SCHEMA,
          },
        },
      }),
    }).catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new LLMResponseError(
          `LLM request timed out after ${this.timeoutMs}ms.`,
        );
      }

      throw new LLMResponseError(
        error instanceof Error
          ? `LLM request failed: ${error.message}`
          : "LLM request failed.",
      );
    });

    const body = (await response
      .json()
      .catch(() => null)) as GroqResponse | null;

    if (!response.ok) {
      throw new LLMResponseError(
        body?.error?.message ??
          `LLM request failed with status ${response.status}.`,
      );
    }

    const content = body?.choices?.[0]?.message?.content;

    if (!content) {
      throw new LLMResponseError("LLM response did not include content.");
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(content);
    } catch {
      throw new LLMResponseError("LLM response content was not valid JSON.");
    }

    const candidates = validateCandidates(parsed);

    return candidates.map((candidate) => ({
      id: randomUUID(),
      category: candidate.category,
      label: candidate.category,
      bucket: candidate.bucket,
      value: candidate.value,
      quote: candidate.quote,
      quoteStart: null,
      quoteEnd: null,
      provenance: "source_text",
      degraded: false,
      version: 1,
    }));
  }
}

export function createConfiguredExtractionClient(): LLMClient | null {
  const apiKey = process.env.GROQ_API_KEY ?? process.env.LLM_API_KEY;

  if (!apiKey?.trim()) {
    return null;
  }

  return new GroqExtractionClient({ apiKey });
}
