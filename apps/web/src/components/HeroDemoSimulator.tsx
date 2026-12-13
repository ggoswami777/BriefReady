import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, ScanSearch } from "lucide-react";

type DemoToken = {
  text: string;
  bucket?: "confirmed" | "unclear";
  category?: string;
};

const MESSAGE_SEGMENTS: DemoToken[] = [
  { text: "Hi, I need an " },
  {
    text: "e-commerce website",
    bucket: "confirmed",
    category: "Deliverable",
  },
  { text: " for my " },
  { text: "shoe brand", bucket: "confirmed", category: "Product" },
  { text: ". We need it " },
  { text: "by the 15 tareekh", bucket: "unclear", category: "Deadline" },
  { text: ", with " },
  { text: "around 5-10 pages", bucket: "unclear", category: "Page count" },
  { text: ". It should feel " },
  { text: "modern", bucket: "unclear", category: "Look & feel" },
  { text: " and let customers " },
  {
    text: "browse shoes, view sizes, add to cart, and checkout",
    bucket: "confirmed",
    category: "Features",
  },
  { text: ". " },
  {
    text: "Budget is not decided",
    bucket: "unclear",
    category: "Budget",
  },
  { text: ". We also need to " },
  {
    text: "figure out the domain and hosting",
    bucket: "unclear",
    category: "Hosting",
  },
  { text: "." },
];

const BUCKET_CARDS = [
  {
    bucket: "confirmed" as const,
    title: "E-commerce website",
    category: "Project type & goal",
    quote: '"e-commerce website"',
  },
  {
    bucket: "unclear" as const,
    title: "To be confirmed (month missing)",
    category: "Timeline",
    quote: '"by the 15 tareekh"',
  },
  {
    bucket: "unclear" as const,
    title: "To be confirmed (range vague)",
    category: "Deliverables & pages",
    quote: '"around 5-10 pages"',
  },
  {
    bucket: "missing" as const,
    title: "To be confirmed",
    category: "Payment gateway",
    quote: "No quote in client message",
  },
];

export function HeroDemoSimulator() {
  const [activeCardIndex, setActiveCardIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveCardIndex((prev) => (prev + 1) % BUCKET_CARDS.length);
    }, 2400);

    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="border-beam glass-panel relative overflow-hidden rounded-2xl p-4 sm:p-5 shadow-2xl">
      {/* Animated Scan Line */}
      <div
        aria-hidden="true"
        className="animate-scan-beam pointer-events-none absolute inset-x-0 h-14 bg-gradient-to-b from-transparent via-emerald-400/15 to-transparent"
      />

      {/* Top Window Chrome */}
      <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-2 font-mono text-[11px] text-[var(--text-muted)]">
            guardrail-verifier.ts · quote-check active
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
          <ScanSearch className="h-3 w-3" />0 INVENTED FACTS
        </span>
      </div>

      {/* Simulated Client Message */}
      <div className="mb-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <span>Client WhatsApp / Chat Message</span>
          <span className="font-mono text-emerald-400">Exact Substring Lock</span>
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)] sm:text-[13px]">
          {MESSAGE_SEGMENTS.map((seg, i) => {
            if (!seg.bucket) {
              return <span key={i}>{seg.text}</span>;
            }
            const isConfirmed = seg.bucket === "confirmed";
            return (
              <span
                key={i}
                className={`mx-0.5 inline rounded px-1 py-0.5 font-medium ${
                  isConfirmed
                    ? "border-b-2 border-emerald-500 bg-emerald-500/15 text-[var(--text-primary)]"
                    : "border-b-2 border-amber-500 bg-amber-500/15 text-[var(--text-primary)]"
                }`}
              >
                {seg.text}
              </span>
            );
          })}
        </p>
      </div>

      {/* Sorted 3-Bucket Output */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {BUCKET_CARDS.map((card, index) => {
          const isFocused = index === activeCardIndex;
          const badgeMap = {
            confirmed: {
              cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/35",
              icon: CheckCircle2,
              label: "CONFIRMED",
            },
            unclear: {
              cls: "bg-amber-500/15 text-amber-400 border-amber-500/35",
              icon: AlertTriangle,
              label: "UNCLEAR",
            },
            missing: {
              cls: "bg-rose-500/15 text-rose-400 border-rose-500/35",
              icon: HelpCircle,
              label: "MISSING",
            },
          }[card.bucket];

          const Icon = badgeMap.icon;

          return (
            <div
              key={card.category}
              onMouseEnter={() => setActiveCardIndex(index)}
              className={`rounded-xl border p-3 transition-all duration-300 ${
                isFocused
                  ? "scale-[1.02] border-emerald-500/50 bg-[var(--bg-card)] shadow-lg shadow-emerald-500/10"
                  : "border-[var(--border-subtle)] bg-[var(--bg-muted)] opacity-85"
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {card.category}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeMap.cls}`}
                >
                  <Icon className="h-2.5 w-2.5" />
                  {badgeMap.label}
                </span>
              </div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {card.title}
              </p>
              <p className="mt-1 truncate font-mono text-[11px] text-[var(--text-muted)]">
                {card.quote}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
