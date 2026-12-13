import { useState } from "react";
import { Link } from "react-router-dom";
import type { BriefItem } from "@briefready/schema";
import { buildClarifyQuestions } from "../lib/apiClient";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Link2,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

type QuestionsPanelProps = {
  items: BriefItem[];
  clientSlug: string;
  workspaceName: string;
};

export function QuestionsPanel({
  items,
  clientSlug,
  workspaceName,
}: QuestionsPanelProps) {
  const questions = buildClarifyQuestions(items);
  const [expandedGuides, setExpandedGuides] = useState<Record<string, boolean>>({});
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);

  const clarifyPath = `/clarify/${clientSlug}`;
  const clarifyFullUrl = `${window.location.origin}${clarifyPath}`;

  async function copyClarifyLink() {
    await navigator.clipboard.writeText(clarifyFullUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  async function copyOneQuestion(itemId: string, category: string, question: string) {
    await navigator.clipboard.writeText(`${category}: ${question}`);
    setCopiedQuestionId(itemId);
    window.setTimeout(() => setCopiedQuestionId(null), 1600);
  }

  async function copyWhatsAppQuestions() {
    const lines = [
      `Hi! Quick questions to finalize scope for *${workspaceName}*:`,
      "",
      ...questions.map(
        (q, index) => `${index + 1}. *${q.category}*: ${q.question}`,
      ),
      "",
      `Or answer in 30 seconds here (no login needed): ${clarifyFullUrl}`,
    ];
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedQuestions(true);
    window.setTimeout(() => setCopiedQuestions(false), 1800);
  }

  return (
    <div className="space-y-4">
      {/* Green Client Clarification Link Card (P8) */}
      <div className="rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 via-cyan-500/5 to-transparent p-3.5 transition-all hover:border-emerald-500/55">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 tone-emerald" />
            <span className="text-xs font-bold text-[var(--text-primary)]">
              Client Clarification Link (No Login)
            </span>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold tone-emerald">
            {questions.length} open
          </span>
        </div>

        <p className="mb-3 text-xs text-[var(--text-secondary)]">
          Send this private link or copy questions into WhatsApp. Clients only
          see open questions — never your raw text or audit notes.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyClarifyLink()}
            className="btn-shimmer inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Link Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Client Link
              </>
            )}
          </button>

          <button
            type="button"
            disabled={questions.length === 0}
            onClick={() => void copyWhatsAppQuestions()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-emerald-500/45 disabled:opacity-50"
          >
            {copiedQuestions ? (
              <>
                <Check className="h-3.5 w-3.5 tone-emerald" />
                Copied All
              </>
            ) : (
              <>
                <MessageSquareText className="h-3.5 w-3.5" />
                Copy All Questions
              </>
            )}
          </button>

          <Link
            to={clarifyPath}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] no-underline transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Form
          </Link>
        </div>
      </div>

      {/* Deterministic Questions List ordered by priority */}
      {questions.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center text-xs font-medium tone-emerald">
          All 10 standard project decisions are confirmed. No open questions!
        </div>
      ) : (
        <div className="grid max-h-[380px] gap-2.5 overflow-y-auto pr-1">
          {questions.map((q, index) => {
            const expanded = Boolean(expandedGuides[q.itemId]);
            const isCopied = copiedQuestionId === q.itemId;
            return (
              <article
                key={q.itemId}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3 transition-all hover:border-[var(--border-strong)] hover:bg-[var(--bg-card)]"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--bg-card)] font-mono text-[10px] font-bold text-[var(--text-secondary)]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {q.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        q.bucket === "unclear"
                          ? "border-amber-500/35 bg-amber-500/15 tone-amber"
                          : "border-rose-500/35 bg-rose-500/15 tone-rose"
                      }`}
                    >
                      {q.bucket}
                    </span>
                    <button
                      type="button"
                      title="Copy this question"
                      onClick={() =>
                        void copyOneQuestion(q.itemId, q.category, q.question)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-emerald-500/40 hover:text-[var(--text-primary)]"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3 tone-emerald" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-xs font-medium text-[var(--text-primary)] sm:text-[13px]">
                  {q.question}
                </p>

                {q.quote ? (
                  <p className="mt-1.5 font-mono text-[11px] tone-amber">
                    Client wrote: &ldquo;{q.quote}&rdquo;
                  </p>
                ) : (
                  <p className="mt-1.5 font-mono text-[11px] text-[var(--text-muted)]">
                    Not mentioned in original message
                  </p>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedGuides((prev) => ({
                      ...prev,
                      [q.itemId]: !prev[q.itemId],
                    }))
                  }
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold tone-cyan hover:opacity-80"
                >
                  <Sparkles className="h-3 w-3" />
                  Neutral Option Guide
                  {expanded ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>

                {expanded ? (
                  <ul className="mt-2 space-y-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                    {q.optionGuide.map((tip) => (
                      <li key={tip} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-cyan-400" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
