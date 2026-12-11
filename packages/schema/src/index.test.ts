import { describe, expect, it } from "vitest";
import { ItemSchema, renderItemValue } from "./index";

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