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