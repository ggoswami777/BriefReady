import { describe, expect, it } from "vitest";
import {
  STANDARD_DECISIONS,
  formatWorkspaceExport as formatFromSchema,
  type BriefItem,
} from "@briefready/schema";
import {
  formatWorkspaceExport as formatFromWeb,
  type ExportBriefInput,
} from "./exportBrief";

function createItems(): BriefItem[] {
  return STANDARD_DECISIONS.map((category, index) => ({
    id: `web-export-${index}`,
    category,
    label: category,
    bucket: category === "Budget" ? "missing" : "confirmed",
    value: category === "Budget" ? null : `Value for ${category}`,
    quote: category === "Budget" ? null : `Quote for ${category}`,
    quoteStart: category === "Budget" ? null : 0,
    quoteEnd: category === "Budget" ? null : 1,
    provenance: "source_text",
    degraded: false,
    version: 1,
  }));
}

describe("web export formatter", () => {
  const input: ExportBriefInput = {
    workspaceName: "Export parity workspace",
    items: createItems(),
    clientClarifyUrl: "https://app.example/clarify/client-slug",
  };

  it.each(["text", "markdown", "whatsapp"] as const)(
    "uses byte-identical shared %s output",
    (format) => {
      expect(formatFromWeb(input, format)).toBe(
        formatFromSchema(input, format),
      );
    },
  );
});
