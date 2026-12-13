import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createConfiguredExtractionClient,
  GroqExtractionClient,
} from "./groqClient";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createConfiguredExtractionClient", () => {
  it("uses LLM_API_KEY when GROQ_API_KEY is empty", () => {
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("LLM_API_KEY", "test-groq-key");

    expect(createConfiguredExtractionClient()).toBeInstanceOf(
      GroqExtractionClient,
    );
  });

  it("returns null when no provider key is configured", () => {
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("LLM_API_KEY", "");

    expect(createConfiguredExtractionClient()).toBeNull();
  });
});
