import type { BriefItem } from "@briefready/schema";

export type ValidationIssue = {
  path: string;
  message: string;
};

export type RepairContext = {
  attempt: number;
  issues: ValidationIssue[];
  previousResponse?: string;
};

export type LLMExtractionRequest = {
  rawText: string;
  repair?: RepairContext;
};

export interface LLMClient {
  extract(
    request: string | LLMExtractionRequest,
  ): Promise<BriefItem[]>;
}

export class LLMConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LLMConfigurationError";
  }
}

export class LLMResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LLMResponseError";
  }
}

export class LLMValidationError extends LLMResponseError {
  readonly issues: ValidationIssue[];
  readonly previousResponse?: string;

  constructor(
    message: string,
    issues: ValidationIssue[],
    previousResponse?: string,
  ) {
    super(message);
    this.name = "LLMValidationError";
    this.issues = issues;
    this.previousResponse = previousResponse;
  }
}