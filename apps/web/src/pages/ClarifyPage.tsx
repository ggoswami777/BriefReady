import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import {
  getClarifySession,
  submitClarifyAnswers,
  type ClarifySession,
} from "../lib/apiClient";
import { CLARIFY_CONFIG } from "../lib/clarifyConfig";

export function ClarifyPage() {
  const { slug } = useParams();
  const [session, setSession] = useState<ClarifySession | null>(null);
  const [selectedChip, setSelectedChip] = useState<Record<string, string>>({});
  const [customText, setCustomText] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryAction, setRetryAction] = useState<"load" | "submit">("load");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    async function load() {
      if (!slug) {
        setError("Invalid clarification link.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const loaded = await getClarifySession(slug);
        setSession(loaded);
      } catch (caughtError) {
        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Could not load clarification questions.",
        );
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [slug, loadAttempt]);

  async function submitAnswers() {
    if (!slug || !session) {
      return;
    }

    setSubmitting(true);
    setRetryAction("submit");
    setError(null);

    try {
      const payload = session.questions.map((q) => {
        const chip = selectedChip[q.itemId];
        if (chip === "__not_sure__") {
          return { itemId: q.itemId, value: null };
        }
        if (chip && chip !== "__custom__") {
          return { itemId: q.itemId, value: chip };
        }
        return {
          itemId: q.itemId,
          value: customText[q.itemId]?.trim() || null,
        };
      });

      await submitClarifyAnswers(slug, payload);
      setSubmitted(true);
      setRetryAction("load");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not save your answers.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submitAnswers();
  }

  return (
    <div className="relative min-h-screen">
      <div
        aria-hidden="true"
        className="saas-grid-bg pointer-events-none fixed inset-0 z-0"
      />
      <Navbar clientOnly />

      <main className="relative z-10 mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="glass-card mx-auto flex max-w-xl flex-col items-center rounded-2xl p-10 text-center">
            <Loader2 className="h-7 w-7 animate-spin tone-emerald" />
            <p className="mt-3 text-sm font-medium text-[var(--text-secondary)]">
              Loading your project questions...
            </p>
          </div>
        ) : error ? (
          <div className="glass-card mx-auto max-w-xl rounded-2xl border-rose-500/35 p-6 text-center">
            <p className="text-sm font-medium tone-rose">{error}</p>
            <button
              type="button"
              onClick={() => {
                if (retryAction === "submit") {
                  void submitAnswers();
                } else {
                  setLoadAttempt((attempt) => attempt + 1);
                }
              }}
              className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold tone-rose transition-colors hover:bg-rose-500/25"
            >
              Retry
            </button>
          </div>
        ) : submitted ? (
          <div className="animate-pop-in glass-card mx-auto max-w-xl rounded-3xl border-emerald-500/40 p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 tone-emerald">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
              Thanks! Your answers are saved.
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
              Your freelancer now has your clarified decisions. Anything marked{" "}
              <strong>&ldquo;Not sure yet&rdquo;</strong> remains safely open as{" "}
              <em>To be confirmed</em> — nothing is guessed.
            </p>
          </div>
        ) : session ? (
          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* Left / Main: Open Questions Form */}
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-5 lg:col-span-8"
            >
              <header className="glass-panel rounded-2xl p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold tone-emerald">
                    <ShieldCheck className="h-3 w-3" />
                    CLARIFICATION FORM
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {session.questions.length} open decision
                    {session.questions.length === 1 ? "" : "s"}
                  </span>
                </div>
                <h1 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                  Help us lock {session.workspaceName}
                </h1>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                  Answer only the open questions below. Nothing is pre-selected
                  — choose an option, type custom text, or pick{" "}
                  <strong>Not sure yet</strong>.
                </p>
                {session.source === "local_preview" ? (
                  <p className="mt-2.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-[11px] tone-cyan">
                    Preview mode: rendered from local workspace cache (syncs
                    automatically via <code>/api/clarify/:slug</code> when
                    enabled on the backend).
                  </p>
                ) : null}
              </header>

              {session.questions.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 tone-emerald" />
                  <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                    No open questions left! Everything is confirmed.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {session.questions.map((q, index) => {
                      const config = CLARIFY_CONFIG[q.category];
                      const chosenChip = selectedChip[q.itemId] ?? "";
                      const isNotSure = chosenChip === "__not_sure__";
                      const showCustomInput =
                        !config?.chips || chosenChip === "__custom__";

                      return (
                        <article
                          key={q.itemId}
                          className="glass-card rounded-2xl p-4 sm:p-5"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold tone-emerald">
                              {String(index + 1).padStart(2, "0")} · {q.category}
                            </span>
                          </div>

                          <label
                            htmlFor={`clarify-${q.itemId}`}
                            className="block text-sm font-bold text-[var(--text-primary)]"
                          >
                            {q.question}
                          </label>

                          {/* Config-driven Choice Chips ending with Custom & Not sure yet (nothing pre-selected) */}
                          {config?.chips ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {config.chips.map((chip) => {
                                const active = chosenChip === chip.value;
                                return (
                                  <button
                                    key={chip.label}
                                    type="button"
                                    onClick={() =>
                                      setSelectedChip((prev) => ({
                                        ...prev,
                                        [q.itemId]:
                                          prev[q.itemId] === chip.value
                                            ? ""
                                            : chip.value,
                                      }))
                                    }
                                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                                      active
                                        ? "border-emerald-500 bg-emerald-500/20 tone-emerald shadow-sm"
                                        : "border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                                    }`}
                                  >
                                    {chip.label}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedChip((prev) => ({
                                    ...prev,
                                    [q.itemId]:
                                      prev[q.itemId] === "__not_sure__"
                                        ? ""
                                        : "__not_sure__",
                                  }))
                                }
                                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                                  isNotSure
                                    ? "border-amber-500 bg-amber-500/20 tone-amber"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                                }`}
                              >
                                Not sure yet
                              </button>
                            </div>
                          )}

                          {showCustomInput || !isNotSure ? (
                            <input
                              id={`clarify-${q.itemId}`}
                              type="text"
                              disabled={isNotSure || (Boolean(config?.chips) && chosenChip !== "" && chosenChip !== "__custom__")}
                              value={
                                isNotSure
                                  ? ""
                                  : config?.chips &&
                                      chosenChip &&
                                      chosenChip !== "__custom__"
                                    ? chosenChip
                                    : customText[q.itemId] ?? ""
                              }
                              onChange={(e) =>
                                setCustomText((prev) => ({
                                  ...prev,
                                  [q.itemId]: e.target.value,
                                }))
                              }
                              placeholder={
                                isNotSure
                                  ? "Marked as Not sure yet (remains To be confirmed)"
                                  : "Type your answer or pick an option above..."
                              }
                              className="mt-3 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-emerald-500 disabled:opacity-60"
                            />
                          ) : null}

                          {/* Neutral Option Guide (Balanced trade-offs, no "best" or "recommended") */}
                          <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3">
                            <p className="mb-1.5 flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider tone-cyan">
                              <Sparkles className="h-3 w-3" />
                              Neutral Option Guide
                            </p>
                            {config?.neutralGuide ? (
                              <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                                {config.neutralGuide.map((entry) => (
                                  <li key={entry.option}>
                                    <strong className="text-[var(--text-primary)]">
                                      {entry.option}:
                                    </strong>{" "}
                                    {entry.tradeOff}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                                {q.optionGuide.map((tip) => (
                                  <li key={tip}>• {tip}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting Answers...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Submit Clarification Answers
                      </>
                    )}
                  </button>
                </>
              )}
            </form>

            {/* Right Column on Desktop (Stacked Cleanly on Mobile): P9 Info Cards */}
            <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-24">
              <div className="glass-card rounded-2xl p-5">
                <div className="mb-2 flex items-center gap-2">
                  <Clock className="h-4 w-4 tone-emerald" />
                  <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    What happens next
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Your answers update the project brief directly and mark each
                  answered item as coming from your form. Your freelancer can
                  then finalize the checklist and timeline with you before any
                  work begins.
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5">
                <div className="mb-2 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 tone-cyan" />
                  <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    No auto-decisions
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Nothing is pre-selected or assumed on your behalf. If a
                  decision is not ready yet, choose{" "}
                  <strong>Not sure yet</strong> — it stays marked{" "}
                  <em>To be confirmed</em> instead of guessing.
                </p>
              </div>
            </aside>
          </div>
        ) : null}
      </main>
    </div>
  );
}
