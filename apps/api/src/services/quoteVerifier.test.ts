import { describe, expect, it } from "vitest";
import { verifySourceQuote } from "./quoteVerifier";

describe("verifySourceQuote", () => {
  it("keeps an exact quote and returns its original offsets", () => {
    const rawText = "We need it by the 15 tareekh.";

    const result = verifySourceQuote(rawText, {
      id: "00000000-0000-4000-8000-000000000001",
      category: "Timeline",
      label: "Timeline",
      bucket: "unclear",
      value: null,
      quote: "by the 15 tareekh",
      quoteStart: null,
      quoteEnd: null,
      provenance: "source_text",
      degraded: false,
      version: 1,
    });

    expect(result.quoteRejected).toBe(false);
    expect(result.item.quote).toBe("by the 15 tareekh");
    expect(result.item.quoteStart).toBe(11);
    expect(result.item.quoteEnd).toBe(28);
  });

  it("degrades a fabricated quote to missing", () => {
    const result = verifySourceQuote("Build a website.", {
      id: "00000000-0000-4000-8000-000000000002",
      category: "Budget",
      label: "Budget",
      bucket: "confirmed",
      value: "INR 50,000",
      quote: "The budget is INR 50,000",
      quoteStart: null,
      quoteEnd: null,
      provenance: "source_text",
      degraded: false,
      version: 1,
    });

    expect(result.quoteRejected).toBe(true);
    expect(result.item.bucket).toBe("missing");
    expect(result.item.value).toBeNull();
    expect(result.item.quote).toBeNull();
    expect(result.item.degraded).toBe(true);
  });
});