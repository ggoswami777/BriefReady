import type { DecisionCategory } from "@briefready/schema";

export type ChoiceChip = {
  label: string;
  value: string;
};

export type CategoryClarifyConfig = {
  chips?: ChoiceChip[];
  neutralGuide: Array<{
    option: string;
    tradeOff: string;
  }>;
};

/**
 * Config-driven choice chips and neutral option guides (P9).
 * Every chip list ends with "Custom" and "Not sure yet", with nothing pre-selected.
 * Option guides are pre-written neutral trade-offs without "best" or "recommended" wording.
 */
export const CLARIFY_CONFIG: Partial<Record<DecisionCategory, CategoryClarifyConfig>> = {
  "Deliverables and page count": {
    chips: [
      { label: "1–3 pages", value: "1–3 pages" },
      { label: "5 pages", value: "5 pages" },
      { label: "7 pages", value: "7 pages" },
      { label: "10 pages", value: "10 pages" },
      { label: "Custom", value: "__custom__" },
      { label: "Not sure yet", value: "__not_sure__" },
    ],
    neutralGuide: [
      {
        option: "5 pages",
        tradeOff: "Covers Home, About, Services, Portfolio/Products, and Contact. Faster launch and lower build effort.",
      },
      {
        option: "7 pages",
        tradeOff: "Adds dedicated sub-pages such as FAQs, Pricing, or Team alongside the core five pages.",
      },
      {
        option: "10 pages",
        tradeOff: "Supports separate detail pages per product or service line; requires more copy and photos up front.",
      },
    ],
  },
  Budget: {
    chips: [
      { label: "Under INR 15,000", value: "Under INR 15,000" },
      { label: "INR 15,000 – 35,000", value: "INR 15,000 – 35,000" },
      { label: "INR 35,000 – 75,000", value: "INR 35,000 – 75,000" },
      { label: "INR 75,000+", value: "INR 75,000+" },
      { label: "Custom", value: "__custom__" },
      { label: "Not sure yet", value: "__not_sure__" },
    ],
    neutralGuide: [
      {
        option: "Under INR 15,000",
        tradeOff: "Typically aligns with a single landing page or minimal brochure site with standard templates.",
      },
      {
        option: "INR 15,000 – 35,000",
        tradeOff: "Covers multi-page business sites with forms and basic integrations.",
      },
      {
        option: "INR 35,000 – 75,000+",
        tradeOff: "Supports custom workflows, e-commerce checkout, accounts, or dashboards.",
      },
    ],
  },
  "Content and assets ownership": {
    chips: [
      { label: "Client will provide", value: "Client will provide all photos and text" },
      { label: "Freelancer to source/write", value: "Need freelancer to source photos and write copy" },
      { label: "Both (split)", value: "Both client and freelancer will share content work" },
      { label: "Custom", value: "__custom__" },
      { label: "Not sure yet", value: "__not_sure__" },
    ],
    neutralGuide: [
      {
        option: "Client will provide",
        tradeOff: "Keeps project cost lower and uses authentic brand material; timeline depends on when files are ready.",
      },
      {
        option: "Freelancer to source/write",
        tradeOff: "Reduces client workload using stock media and drafted copy; adds copywriting/sourcing scope.",
      },
      {
        option: "Both (split)",
        tradeOff: "Client supplies brand/product photos while freelancer structures headlines and layout copy.",
      },
    ],
  },
  "Domain, hosting and tech": {
    chips: [
      { label: "Already own both", value: "Already own domain and hosting" },
      { label: "Own domain, need hosting", value: "Own domain, need hosting setup" },
      { label: "Need both set up", value: "Need both domain and hosting set up" },
      { label: "Custom", value: "__custom__" },
      { label: "Not sure yet", value: "__not_sure__" },
    ],
    neutralGuide: [
      {
        option: "Already own both",
        tradeOff: "Launch happens directly on your existing accounts once credentials are shared.",
      },
      {
        option: "Need both set up",
        tradeOff: "Domain registration and hosting subscription are registered in your name and billed separately.",
      },
    ],
  },
  "Payment setup": {
    chips: [
      { label: "UPI / Cards / Netbanking", value: "Online payments via UPI, cards, and netbanking" },
      { label: "Cash / Manual transfer", value: "Manual bank transfer or cash on delivery only" },
      { label: "No payments needed", value: "No online payment needed" },
      { label: "Custom", value: "__custom__" },
      { label: "Not sure yet", value: "__not_sure__" },
    ],
    neutralGuide: [
      {
        option: "Online payments",
        tradeOff: "Requires a merchant account (e.g. Razorpay, Stripe) and KYC verification before going live.",
      },
      {
        option: "No payments needed",
        tradeOff: "Visitors submit enquiries or orders without online checkout, avoiding gateway fees and KYC.",
      },
    ],
  },
};
