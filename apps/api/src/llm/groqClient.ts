import { randomUUID } from "node:crypto";
import {
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
<<<<<<< HEAD
import {
  LLM_EXTRACTION_JSON_SCHEMA,
  LlmExtractionResponseSchema,
  type LlmCandidateItem,
} from "./promptV1";
=======
import { getRuntimeConfig } from "../config";
>>>>>>> upstream/main
import {
  LLMConfigurationError,
  LLMResponseError,
  LLMValidationError,
  type LLMClient,
  type LLMExtractionRequest,
  type ValidationIssue,
} from "./client";
import {
<<<<<<< HEAD
  buildExtractionUserPrompt,
  EXTRACTION_SYSTEM_PROMPT_V1,
} from "./promptV1";

const DEFAULT_MODEL = "openai/gpt-oss-20b";
const DEFAULT_BASE_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_TIMEOUT_MS = 12_000;
=======
  LLM_EXTRACTION_JSON_SCHEMA,
  LlmExtractionResponseSchema,
  type LlmCandidateItem,
  buildExtractionUserPromptV2,
  EXTRACTION_SYSTEM_PROMPT_V2,
} from "./promptV2";

const DEFAULT_MODEL = "openai/gpt-oss-20b";
const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1/chat/completions";
>>>>>>> upstream/main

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

function toValidationIssues(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): ValidationIssue[] {
  return issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.join(".") : "$",
    message: issue.message,
  }));
}

function serializeForRepair(value: unknown): string | undefined {
  try {
    return JSON.stringify(value);
  } catch {
    return undefined;
  }
}

function validateCandidates(value: unknown): LlmCandidateItem[] {
  const parsed = LlmExtractionResponseSchema.safeParse(value);

  if (!parsed.success) {
    throw new LLMValidationError(
      "LLM response did not match the extraction schema.",
      toValidationIssues(parsed.error.issues),
      serializeForRepair(value),
    );
  }

  return parsed.data.items;
}

<<<<<<< HEAD
function toBriefItems(
  candidates: LlmCandidateItem[],
): BriefItem[] {
=======
function toBriefItems(candidates: LlmCandidateItem[]): BriefItem[] {
>>>>>>> upstream/main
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
<<<<<<< HEAD
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async extract(
    input: string | LLMExtractionRequest,
  ): Promise<BriefItem[]> {
=======
    this.timeoutMs = options?.timeoutMs ?? getRuntimeConfig().llmTimeoutMs;
  }

  async extract(input: string | LLMExtractionRequest): Promise<BriefItem[]> {
>>>>>>> upstream/main
    const request: LLMExtractionRequest =
      typeof input === "string" ? { rawText: input } : input;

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
<<<<<<< HEAD
            content: EXTRACTION_SYSTEM_PROMPT_V1,
          },
          {
            role: "user",
            content: buildExtractionUserPrompt(
=======
            content: EXTRACTION_SYSTEM_PROMPT_V2,
          },
          {
            role: "user",
            content: buildExtractionUserPromptV2(
>>>>>>> upstream/main
              request.rawText,
              request.repair,
            ),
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
<<<<<<< HEAD
      throw new LLMResponseError(
        "LLM response did not include content.",
      );
=======
      throw new LLMResponseError("LLM response did not include content.");
>>>>>>> upstream/main
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(content);
    } catch {
      throw new LLMValidationError(
        "LLM response content was not valid JSON.",
        [
          {
            path: "$",
            message: "response content was not valid JSON",
          },
        ],
        content,
      );
    }

    return toBriefItems(validateCandidates(parsed));
  }
}

export function createConfiguredExtractionClient(): LLMClient | null {
  const apiKey = process.env.GROQ_API_KEY ?? process.env.LLM_API_KEY;

  if (!apiKey?.trim()) {
    return null;
  }

  return new GroqExtractionClient({ apiKey });
<<<<<<< HEAD
}
=======
}
>>>>>>> upstream/main
