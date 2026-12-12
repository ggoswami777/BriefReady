import { describe, expect, it } from "vitest";
import { analyzeRawText } from "./extractor";

const shoeStoreMessage =
  "Hi, I need an e-commerce website for my shoe brand. We need it by the 15 tareekh, with around 5-10 pages. It should feel modern and let customers browse shoes, view sizes, add to cart, and checkout. We have a logo, but I am not sure yet who will provide the product photos and descriptions. Budget is not decided. We also need to figure out the domain and hosting.";

describe("analyzeRawText", () => {
  it("always returns all ten standard decisions", async () => {
    const result = await analyzeRawText(shoeStoreMessage);

    expect(result.items).toHaveLength(10);
  });

  it("keeps a bare 15 tareekh deadline unclear", async () => {
    const result = await analyzeRawText(shoeStoreMessage);
    const timeline = result.items.find(
      (item) => item.category === "Timeline",
    );

    expect(timeline?.bucket).toBe("unclear");
    expect(timeline?.value).toBeNull();
    expect(timeline?.quote).toBe("by the 15 tareekh");
  });

  it("keeps an explicitly undecided budget unclear", async () => {
    const result = await analyzeRawText(shoeStoreMessage);
    const budget = result.items.find((item) => item.category === "Budget");

    expect(budget?.bucket).toBe("unclear");
    expect(budget?.value).toBeNull();
    expect(budget?.quote).toBe("Budget is not decided");
  });
});