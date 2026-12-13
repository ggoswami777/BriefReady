import { z } from "zod";

export const STANDARD_DECISIONS = [
  "Project type and goal",
  "Deliverables and page count",
  "Key features",
  "Content and assets ownership",
  "Timeline",
  "Budget",
  "Look and feel",
  "Domain, hosting and tech",
  "Payment setup",
  "Definition of done",
] as const;

export type DecisionCategory = (typeof STANDARD_DECISIONS)[number];

export const BucketSchema = z.enum(["confirmed", "unclear", "missing"]);
export type Bucket = z.infer<typeof BucketSchema>;

export const ProvenanceSchema = z.enum([
  "source_text",
  "client_form",
  "freelancer",
]);
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const ItemSchema = z
  .object({
    id: z.string().min(1),
    category: z.enum(STANDARD_DECISIONS),
    label: z.string().min(1),
    bucket: BucketSchema,
    value: z.string().nullable(),
    quote: z.string().nullable(),
    quoteStart: z.number().int().nonnegative().nullable(),
    quoteEnd: z.number().int().nonnegative().nullable(),
    provenance: ProvenanceSchema,
    degraded: z.boolean(),
    version: z.number().int().min(1),
  })
  .superRefine((item, ctx) => {
    if (item.provenance === "source_text") {
      if (item.bucket === "confirmed") {
        if (!item.value || !item.quote) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "source_text + confirmed requires both value and quote",
          });
        }
      } else if (item.bucket === "unclear") {
        if (!item.quote || item.value !== null) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "source_text + unclear requires quote and value = null",
          });
        }
      }
    }

    if (item.bucket === "missing") {
      if (item.value !== null || item.quote !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "missing items must have value = null and quote = null",
        });
      }
    }
  });

export type BriefItem = z.infer<typeof ItemSchema>;

export function renderItemValue(item: Pick<BriefItem, "value">): string {
  return item.value ?? "To be confirmed";
}

export interface SampleFixture {
  id: string;
  title: string;
  rawText: string;
}

export const SAMPLE_FIXTURES: SampleFixture[] = [
  {
    id: "shoe-store",
    title: "Shoe store (15 tareekh + 5-10 pages)",
    rawText:
      "Hi, I need an e-commerce website for my shoe brand. We need it by the 15 tareekh, with around 5-10 pages. It should feel modern and let customers browse shoes, view sizes, add to cart, and checkout. We have a logo, but I am not sure yet who will provide the product photos and descriptions. Budget is not decided. We also need to figure out the domain and hosting.",
  },
  {
    id: "modern-website",
    title: "Modern website quickly",
    rawText:
      "Build a modern website quickly, nothing too complex, clean and fast.",
  },
  {
    id: "saas-product",
    title: "SaaS landing & dashboard",
    rawText:
      "We need a marketing site and a clean web dashboard for our analytics tool by next month. Need pricing page, user login, and role permissions.",
  },
];

export interface QuestionTemplate {
  question: string;
  priority: number;
  optionGuide: string[];
}

export const QUESTION_TEMPLATES: Record<
  DecisionCategory,
  QuestionTemplate
> = {
  "Project type and goal": {
    priority: 1,
    question: "What are you trying to achieve with this project?",
    optionGuide: [
      "Examples: generate leads, sell products, explain a service, or support existing customers.",
      "You can write a custom goal if none of these describe your project.",
    ],
  },
  "Deliverables and page count": {
    priority: 2,
    question: "What pages or deliverables do you need?",
    optionGuide: [
      "List the pages, screens, or assets you expect.",
      "If you are not sure of the page count yet, choose 'Not sure yet'.",
    ],
  },
  "Key features": {
    priority: 3,
    question: "What should users be able to do?",
    optionGuide: [
      "Examples: browse products, submit a form, book an appointment, log in, or make a payment.",
      "Only select features you actually need for the first version.",
    ],
  },
  "Content and assets ownership": {
    priority: 4,
    question: "Who will provide the logo, photos, text, and other content?",
    optionGuide: [
      "You can provide everything, ask the freelancer to help, or split responsibility.",
      "If content is not ready, say which parts are still pending.",
    ],
  },
  Timeline: {
    priority: 5,
    question: "When do you need the project completed?",
    optionGuide: [
      "Include day, month, and year if there is a fixed deadline.",
      "If timing is flexible, state the preferred time range instead.",
    ],
  },
  Budget: {
    priority: 6,
    question: "What budget range are you comfortable with?",
    optionGuide: [
      "A range helps the freelancer recommend a suitable scope.",
      "You may choose 'Not sure yet' if you need an estimate first.",
    ],
  },
  "Look and feel": {
    priority: 7,
    question: "How should the project look and feel?",
    optionGuide: [
      "Share examples, colours, brands, or words that describe the style.",
      "Words such as 'modern' are useful direction, but examples are clearer.",
    ],
  },
  "Domain, hosting and tech": {
    priority: 8,
    question: "Do you already have a domain or hosting?",
    optionGuide: [
      "Tell us what you already own and what still needs to be set up.",
      "If you are unsure, choose 'Not sure yet'.",
    ],
  },
  "Payment setup": {
    priority: 9,
    question: "Will the project need online payments?",
    optionGuide: [
      "If yes, say which payment methods or provider you prefer.",
      "If no payments are needed, state that clearly.",
    ],
  },
  "Definition of done": {
    priority: 10,
    question: "What must be true for you to consider this project complete?",
    optionGuide: [
      "Examples: all pages are live, forms work, products are uploaded, or the team has been trained.",
      "This helps both sides agree on the handover point.",
    ],
  },
};

export function getQuestionTemplate(
  category: DecisionCategory,
): QuestionTemplate {
  return QUESTION_TEMPLATES[category];
}

export type OpenQuestion = {
  itemId: string;
  category: DecisionCategory;
  bucket: "unclear" | "missing";
  quote: string | null;
  question: string;
  priority: number;
  optionGuide: string[];
};

export function getOpenQuestions(items: BriefItem[]): OpenQuestion[] {
  return items
    .filter(
      (
        item,
      ): item is BriefItem & { bucket: "unclear" | "missing" } =>
        item.bucket === "unclear" || item.bucket === "missing",
    )
    .map((item) => {
      const template = getQuestionTemplate(item.category);
      return {
        itemId: item.id,
        category: item.category,
        bucket: item.bucket,
        quote: item.quote,
        question: template.question,
        priority: template.priority,
        optionGuide: template.optionGuide,
      };
    })
    .sort((left, right) => left.priority - right.priority);
}

export const WORKSPACE_EXPORT_FORMATS = [
  "text",
  "markdown",
  "whatsapp",
] as const;

export type WorkspaceExportFormat =
  (typeof WORKSPACE_EXPORT_FORMATS)[number];

export type WorkspaceExportInput = {
  workspaceName: string;
  items: readonly BriefItem[];
  clientClarifyUrl?: string;
};

type ExportItem = Pick<
  BriefItem,
  "category" | "bucket" | "value" | "quote"
>;

function missingExportItem(
  category: DecisionCategory,
): ExportItem {
  return {
    category,
    bucket: "missing",
    value: null,
    quote: null,
  };
}

function orderedExportItems(
  items: readonly BriefItem[],
): ExportItem[] {
  const itemsByCategory = new Map(
    items.map((item) => [item.category, item]),
  );

  return STANDARD_DECISIONS.map(
    (category) => itemsByCategory.get(category) ?? missingExportItem(category),
  );
}

export function isWorkspaceExportFormat(
  value: unknown,
): value is WorkspaceExportFormat {
  return (
    typeof value === "string" &&
    WORKSPACE_EXPORT_FORMATS.includes(value as WorkspaceExportFormat)
  );
}

export function formatWorkspaceExport(
  input: WorkspaceExportInput,
  format: WorkspaceExportFormat,
): string {
  const workspaceName = input.workspaceName.trim() || "Untitled workspace";
  const ordered = orderedExportItems(input.items);
  const confirmedCount = ordered.filter(
    (item) => item.bucket === "confirmed",
  ).length;
  const questions = ordered
    .filter((item) => item.bucket !== "confirmed")
    .map((item) => {
      const template = getQuestionTemplate(item.category);

      return {
        category: item.category,
        question: template.question,
        priority: template.priority,
      };
    })
    .sort((left, right) => left.priority - right.priority);

  if (format === "markdown") {
    const briefLines = ordered.map(
      (item) =>
        `- **${item.category}:** ${renderItemValue(item)} \`[${item.bucket.toUpperCase()}]\`${item.quote ? ` _(quote: "${item.quote}")_` : ""}`,
    );
    const deliverables = ordered.filter(
      (item) =>
        item.bucket === "confirmed" &&
        (item.category === "Deliverables and page count" ||
          item.category === "Key features"),
    );
    const checklistLines = deliverables.length
      ? deliverables.map((item) => `- [ ] ${renderItemValue(item)}`)
      : ["- [ ] _Confirm deliverables or key features to populate checklist_"];
    const questionLines = questions.length
      ? questions.map(
          ({ category, question }, index) =>
            `${index + 1}. **${category}:** ${question}`,
        )
      : ["All 10 standard project decisions are confirmed."];

    return [
      `# ${workspaceName} — Project Brief`,
      `> Scope clarity: **${confirmedCount} of ${ordered.length} confirmed** · Generated by BriefReady`,
      "",
      "## 1. Verified Project Brief",
      ...briefLines,
      "",
      "## 2. Deliverables Checklist",
      ...checklistLines,
      "",
      "## 3. Open Questions for Client",
      ...questionLines,
    ].join("\n");
  }

  if (format === "whatsapp") {
    const briefSummary = ordered.map(
      (item) => `• *${item.category}*: ${renderItemValue(item)}`,
    );
    const openQuestions = questions.map(
      ({ category, question }, index) =>
        `${index + 1}. *${category}*: ${question}`,
    );

    return [
      `Hi! Thanks for sharing the details for *${workspaceName}*.`,
      "",
      ...(briefSummary.length
        ? ["*Project brief:*", ...briefSummary, ""]
        : []),
      ...(openQuestions.length
        ? [
            "*Quick questions to lock the exact scope (no guesswork):*",
            ...openQuestions,
          ]
        : ["Everything looks clear and confirmed!"]),
      ...(input.clientClarifyUrl
        ? [
            "",
            `You can also answer in 30 seconds here (no login needed): ${input.clientClarifyUrl}`,
          ]
        : []),
    ].join("\n");
  }

  const briefLines = ordered.map(
    (item) =>
      `${item.category}: ${renderItemValue(item)} [${item.bucket.toUpperCase()}]`,
  );
  const questionLines = questions.map(
    ({ category, question }, index) =>
      `${index + 1}. ${category}: ${question}`,
  );

  return [
    `${workspaceName.toUpperCase()} — BRIEFREADY BRIEF`,
    `Scope Clarity: ${confirmedCount} of ${ordered.length} confirmed`,
    "=".repeat(48),
    "",
    ...briefLines,
    "",
    ...(questionLines.length
      ? ["OPEN QUESTIONS FOR CLIENT", "-".repeat(25), ...questionLines]
      : ["ALL STANDARD DECISIONS CONFIRMED"]),
  ].join("\n");
}
