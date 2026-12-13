import { describe, expect, it } from "vitest";
import {
  formatWorkspaceExport,
  getOpenQuestions,
  ItemSchema,
  renderItemValue,
  STANDARD_DECISIONS,
} from "./index";

const baseItem = {
  id: "item-1",
  category: "Budget" as const,
  label: "Budget",
  quoteStart: null,
  quoteEnd: null,
  degraded: false,
  version: 1,
};

describe("ItemSchema", () => {
  it("accepts a grounded confirmed source-text item", () => {
    const result = ItemSchema.safeParse({
      ...baseItem,
      bucket: "confirmed",
      value: "INR 50,000",
      quote: "Budget is INR 50,000",
      quoteStart: 0,
      quoteEnd: 21,
      provenance: "source_text",
    });

    expect(result.success).toBe(true);
  });

  it("accepts an unclear source-text item with a quote and null value", () => {
    const result = ItemSchema.safeParse({
      ...baseItem,
      bucket: "unclear",
      value: null,
      quote: "Budget is not decided",
      quoteStart: 0,
      quoteEnd: 21,
      provenance: "source_text",
    });

    expect(result.success).toBe(true);
  });

  it("accepts a missing item", () => {
    const result = ItemSchema.safeParse({
      ...baseItem,
      bucket: "missing",
      value: null,
      quote: null,
      provenance: "source_text",
    });

    expect(result.success).toBe(true);
  });

  it("rejects a confirmed source-text item without a quote", () => {
    const result = ItemSchema.safeParse({
      ...baseItem,
      bucket: "confirmed",
      value: "INR 50,000",
      quote: null,
      provenance: "source_text",
    });

    expect(result.success).toBe(false);
  });

  it("rejects a missing item with a value", () => {
    const result = ItemSchema.safeParse({
      ...baseItem,
      bucket: "missing",
      value: "INR 50,000",
      quote: null,
      provenance: "source_text",
    });

    expect(result.success).toBe(false);
  });

  it('renders a null value as "To be confirmed"', () => {
    expect(renderItemValue({ value: null })).toBe("To be confirmed");
    expect(renderItemValue({ value: "Confirmed value" })).toBe(
      "Confirmed value",
    );
  });

  it('rejects unclear item with a non-null value',()=>{
    const result=ItemSchema.safeParse({
        ...baseItem,
        bucket:"unclear",
        value:"INR 50,000",
        quote:"Budget is around 50k maybe",
        provenance:"source_text",
    });
    expect(result.success).toBe(false);
  });

  it('rejects unclear item with a non-null value',()=>{
    const result=ItemSchema.safeParse({
        ...baseItem,
        bucket:"missing",
        value:null,
        quote:"Some random quote",
        provenance:"source_text",
    });
    expect(result.success).toBe(false);
  });

  it("accepts a confirmed item from freelancer or client_form without a quote", () => {
    const result = ItemSchema.safeParse({
      ...baseItem,
      bucket: "confirmed",
      value: "INR 50,000",
      quote: null,
      provenance: "freelancer",
    });
    expect(result.success).toBe(true);
  });
});

describe("formatWorkspaceExport", () => {
  const missingItems = STANDARD_DECISIONS.map((category, index) => ({
    id: `item-${index}`,
    category,
    label: category,
    bucket: "missing" as const,
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    provenance: "source_text" as const,
    degraded: false,
    version: 1,
  }));

  it("renders unresolved values as To be confirmed in each export format", () => {
    for (const format of ["text", "markdown", "whatsapp"] as const) {
      expect(
        formatWorkspaceExport(
          { workspaceName: "Sample", items: missingItems },
          format,
        ),
      ).toContain("To be confirmed");
    }
  });

  it("orders questions by the fixed template priority", () => {
    const markdown = formatWorkspaceExport(
      {
        workspaceName: "Sample",
        items: [...missingItems].reverse(),
      },
      "markdown",
    );

    expect(markdown.indexOf("What are you trying to achieve")).toBeLessThan(
      markdown.indexOf("What pages or deliverables do you need"),
    );
  });

  it("renders every standard decision even when an input item is absent", () => {
    const text = formatWorkspaceExport(
      {
        workspaceName: "Partial workspace",
        items: missingItems.slice(0, 1),
      },
      "text",
    );

    expect(text).toContain("Budget: To be confirmed [MISSING]");
    expect(text).toContain("Definition of done: To be confirmed [MISSING]");
  });

  it("only generates open questions and sorts them by schema priority", () => {
    const items = missingItems.map((item) =>
      item.category === "Budget"
        ? { ...item, bucket: "confirmed" as const, value: "INR 50,000" }
        : item,
    );
    const questions = getOpenQuestions(items);

    expect(questions).toHaveLength(STANDARD_DECISIONS.length - 1);
    expect(questions[0]?.category).toBe("Project type and goal");
    expect(questions.some((question) => question.category === "Budget")).toBe(
      false,
    );
  });
});
