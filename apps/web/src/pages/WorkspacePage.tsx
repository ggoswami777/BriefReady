import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { BriefItem, Bucket } from "@briefready/schema";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  FileOutput,
  HelpCircle,
  History,
  KeyRound,
  Loader2,
  MessageSquareQuote,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { BriefPanel } from "../components/BriefPanel";
import { ExportModal } from "../components/ExportModal";
import { Navbar } from "../components/Navbar";
import { QuestionsPanel } from "../components/QuestionsPanel";
import {
  deleteWorkspace,
  getWorkspace,
  runWorkspaceAnalysis,
  updateWorkspaceItem,
  WorkspaceAuthOrMissingError,
  WorkspaceItemConflictError,
  type GuardrailLog,
  type WorkspaceDetails,
} from "../lib/apiClient";
import {
  getWorkspaceToken,
  hasTokenInUrlHash,
  markWorkspaceUnavailable,
  rememberWorkspace,
  removeWorkspaceFromIndex,
} from "../lib/workspaceIndex";

type AuditFilter = "all" | "confirmed" | "unclear" | "missing";
type RightTab = "questions" | "guardrail" | "audit";
type MobileTab = "source" | "audit" | "brief" | "questions";

function getSpan(
  rawText: string,
  quote: string | null,
  quoteStart: number | null,
  quoteEnd: number | null,
): { start: number; end: number } | null {
  if (
    quoteStart !== null &&
    quoteEnd !== null &&
    quoteStart >= 0 &&
    quoteEnd > quoteStart &&
    quoteEnd <= rawText.length
  ) {
    return { start: quoteStart, end: quoteEnd };
  }

  if (quote) {
    const start = rawText.indexOf(quote);
    if (start >= 0) {
      return { start, end: start + quote.length };
    }
  }

  return null;
}

export function WorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const sourceRef = useRef<HTMLDivElement>(null);

  const [details, setDetails] = useState<WorkspaceDetails | null>(null);
  const [guardrailLog, setGuardrailLog] = useState<GuardrailLog | null>(() => {
    if (!id) return null;
    try {
      const cached = window.sessionStorage.getItem(`briefready:guardrail:${id}`);
      return cached ? (JSON.parse(cached) as GuardrailLog) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [retryAction, setRetryAction] = useState<"load" | "analyze">("load");
  const [error, setError] = useState<string | null>(null);
  const [isBrokenWorkspace, setIsBrokenWorkspace] = useState(false);
  const [filter, setFilter] = useState<AuditFilter>("all");
  const [rightTab, setRightTab] = useState<RightTab>("questions");
  const [mobileTab, setMobileTab] = useState<MobileTab>("source");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [recoveredFromLink, setRecoveredFromLink] = useState(false);
  const [confirmDeleteNow, setConfirmDeleteNow] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const editToken = id ? getWorkspaceToken(id) : null;

  async function loadWorkspace() {
    if (!id || !editToken) {
      setLoading(false);
      setIsBrokenWorkspace(Boolean(id));
      if (id) {
        markWorkspaceUnavailable(id);
      }
      setError(
        "A valid private edit token is required to open this workspace.",
      );
      return;
    }

    const fromHash = hasTokenInUrlHash();
    setLoading(true);
    setError(null);
    setConflictMessage(null);
    setIsBrokenWorkspace(false);

    try {
      const loaded = await getWorkspace(id, editToken);
      setDetails(loaded);
      setGuardrailLog(loaded.guardrailLog ?? null);

      rememberWorkspace({
        id: loaded.workspace.id,
        name: loaded.workspace.name,
        editToken,
        clientSlug: loaded.workspace.clientSlug,
        lastOpened: new Date().toISOString(),
      });

      if (fromHash) {
        setRecoveredFromLink(true);
      }
    } catch (caughtError) {
      if (caughtError instanceof WorkspaceAuthOrMissingError) {
        markWorkspaceUnavailable(id);
        setIsBrokenWorkspace(true);
      }
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not load workspace.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWorkspace();
  }, [id]);

  async function analyze() {
    if (!id || !editToken) {
      setError("A valid private edit token is required.");
      return;
    }

    setAnalyzing(true);
    setRetryAction("analyze");
    setError(null);

    try {
      const analyzed = await runWorkspaceAnalysis(id, editToken);

      setDetails({
        workspace: analyzed.workspace,
        items: analyzed.items,
        auditEvents: analyzed.auditEvents,
      });
      setGuardrailLog(analyzed.guardrailLog);
      setRetryAction("load");
      try {
        window.sessionStorage.setItem(
          `briefready:guardrail:${id}`,
          JSON.stringify(analyzed.guardrailLog),
        );
      } catch {
        // Ignore storage errors.
      }
    } catch (caughtError) {
      if (caughtError instanceof WorkspaceAuthOrMissingError) {
        markWorkspaceUnavailable(id);
        setIsBrokenWorkspace(true);
      }
      setError(
        caughtError instanceof Error ? caughtError.message : "Analysis failed.",
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function saveBriefItem(
    item: BriefItem,
    bucket: Bucket,
    value: string | null,
  ) {
    if (!id || !editToken) {
      setError("A valid private edit token is required.");
      return;
    }

    setSavingItemId(item.id);
    setConflictMessage(null);
    setError(null);

    try {
      const updatedItem = await updateWorkspaceItem({
        workspaceId: id,
        itemId: item.id,
        editToken,
        bucket,
        value,
        expectedVersion: item.version,
      });

      setDetails((current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          workspace: {
            ...current.workspace,
            updatedAt: new Date().toISOString(),
          },
          items: current.items.map((candidate) =>
            candidate.id === updatedItem.id ? updatedItem : candidate,
          ),
        };
      });
    } catch (caughtError) {
      if (caughtError instanceof WorkspaceItemConflictError) {
        setConflictMessage(
          "This item changed elsewhere. Reload the workspace before editing it again.",
        );
        return;
      }

      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not save the item.",
      );
    } finally {
      setSavingItemId(null);
    }
  }

  async function copyPrivateRecoveryLink() {
    if (!id || !editToken) return;
    const url = `${window.location.origin}/w/${id}#t=${encodeURIComponent(editToken)}`;
    await navigator.clipboard.writeText(url);
    setCopiedRecovery(true);
    window.setTimeout(() => setCopiedRecovery(false), 2600);
  }

  async function handleDeleteNow() {
    if (!id || !editToken) return;
    setDeleting(true);
    try {
      await deleteWorkspace(id, editToken);
      navigate("/");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not delete workspace.",
      );
      setDeleting(false);
    }
  }

  function removeUnavailableWorkspace() {
    if (!id) return;
    removeWorkspaceFromIndex(id);
    navigate("/");
  }

  const counters = useMemo(() => {
    const items = details?.items ?? [];
    return {
      all: items.length,
      confirmed: items.filter((item) => item.bucket === "confirmed").length,
      unclear: items.filter((item) => item.bucket === "unclear").length,
      missing: items.filter((item) => item.bucket === "missing").length,
    };
  }, [details]);

  const hasManualEdits = useMemo(
    () =>
      (details?.items ?? []).some((item) => item.provenance === "freelancer"),
    [details],
  );

  const visibleItems = useMemo(() => {
    const items = details?.items ?? [];
    return filter === "all"
      ? items
      : items.filter((item) => item.bucket === filter);
  }, [details, filter]);

  const clarityPercent =
    counters.all > 0 ? Math.round((counters.confirmed / counters.all) * 100) : 0;

  function selectItem(itemId: string) {
    const item = details?.items.find((candidate) => candidate.id === itemId);
    if (!item) {
      return;
    }

    setSelectedItemId(itemId);
    setFilter(item.bucket);
    setMobileTab("audit");

    window.setTimeout(() => {
      const card = document.getElementById(`audit-${itemId}`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.focus();
    }, 30);
  }

  function renderSource() {
    if (!details) {
      return null;
    }

    const rawText = details.workspace.rawText;
    if (!rawText.trim()) {
      return (
        <span className="text-xs text-[var(--text-muted)]">
          No client source message is present in this workspace.
        </span>
      );
    }

    const spans = details.items
      .map((item) => ({
        item,
        span: getSpan(rawText, item.quote, item.quoteStart, item.quoteEnd),
      }))
      .filter(
        (
          candidate,
        ): candidate is {
          item: BriefItem;
          span: { start: number; end: number };
        } => candidate.span !== null,
      )
      .sort((left, right) => left.span.start - right.span.start);

    const output: React.ReactNode[] = [];
    let cursor = 0;

    for (const { item, span } of spans) {
      if (span.start < cursor) {
        continue;
      }

      output.push(rawText.slice(cursor, span.start));
      output.push(
        <button
          key={item.id}
          id={`source-${item.id}`}
          type="button"
          title={`${item.category} (${item.bucket}) · chars ${span.start}..${span.end}`}
          className={`quote-span ${
            item.bucket === "confirmed"
              ? "quote-span-confirmed"
              : "quote-span-unclear"
          } ${selectedItemId === item.id ? "is-selected" : ""}`}
          onClick={() => selectItem(item.id)}
        >
          {rawText.slice(span.start, span.end)}
        </button>,
      );

      cursor = span.end;
    }

    output.push(rawText.slice(cursor));
    return output;
  }

  const showSkeleton = loading || analyzing;

  const sourcePanelContent = (
    <section className="glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider tone-emerald">
            01 · Original Message
          </p>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Client Source Text
          </h2>
        </div>
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          Click highlight to inspect
        </span>
      </div>

      {showSkeleton ? (
        <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4">
          <div className="skeleton-line h-4 w-full" />
          <div className="skeleton-line h-4 w-11/12" />
          <div className="skeleton-line h-4 w-4/5" />
          <div className="skeleton-line h-4 w-5/6" />
        </div>
      ) : (
        <>
          <div
            ref={sourceRef}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 text-sm leading-8 text-[var(--text-primary)] whitespace-pre-wrap"
          >
            {renderSource()}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border-b-2 border-emerald-500 bg-emerald-500/25" />
              Confirmed quote
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border-b-2 border-amber-500 bg-amber-500/25" />
              Unclear quote
            </span>
          </div>
        </>
      )}
    </section>
  );

  const auditPanelContent = (
    <section className="glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider tone-emerald">
            02 · Quote Provenance
          </p>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Extraction Audit
          </h2>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {(["all", "confirmed", "unclear", "missing"] as const).map((bucket) => {
          const active = filter === bucket;
          return (
            <button
              key={bucket}
              type="button"
              onClick={() => setFilter(bucket)}
              className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold capitalize transition-all ${
                active
                  ? "border-emerald-500/50 bg-emerald-500/15 tone-emerald"
                  : "border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {bucket} ({counters[bucket]})
            </button>
          );
        })}
      </div>

      {showSkeleton ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3"
            >
              <div className="skeleton-line h-3.5 w-2/5" />
              <div className="skeleton-line h-4 w-3/4" />
              <div className="skeleton-line h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-muted)] p-6 text-center text-xs text-[var(--text-muted)]">
          No items match the &ldquo;{filter}&rdquo; filter.
        </div>
      ) : (
        <div className="grid max-h-[460px] gap-2.5 overflow-y-auto pr-1">
          {visibleItems.map((item) => {
            const selected = selectedItemId === item.id;
            const bucketIcon =
              item.bucket === "confirmed" ? (
                <CheckCircle2 className="h-3.5 w-3.5 tone-emerald" />
              ) : item.bucket === "unclear" ? (
                <AlertTriangle className="h-3.5 w-3.5 tone-amber" />
              ) : (
                <HelpCircle className="h-3.5 w-3.5 tone-rose" />
              );

            return (
              <article
                key={item.id}
                id={`audit-${item.id}`}
                tabIndex={-1}
                onClick={() => {
                  setSelectedItemId(item.id);
                  setMobileTab("source");
                  window.setTimeout(() => {
                    document
                      .getElementById(`source-${item.id}`)
                      ?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                  }, 30);
                }}
                className={`cursor-pointer rounded-xl border p-3 transition-all outline-none ${
                  selected
                    ? "border-emerald-500 bg-emerald-500/10 shadow-md"
                    : "border-[var(--border-subtle)] bg-[var(--bg-muted)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {bucketIcon}
                    <strong className="text-xs font-bold text-[var(--text-primary)]">
                      {item.category}
                    </strong>
                  </div>
                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                    {item.bucket}
                  </span>
                </div>

                <p className="text-xs font-medium text-[var(--text-primary)]">
                  {item.value ?? "To be confirmed"}
                </p>

                {item.quote ? (
                  <blockquote className="mt-2 border-l-2 border-emerald-500/50 pl-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                ) : (
                  <p className="mt-1.5 font-mono text-[11px] text-[var(--text-muted)]">
                    No quote in the client message.
                  </p>
                )}

                <div className="mt-2 flex items-center gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                  <span>source: {item.provenance}</span>
                  {item.degraded ? (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 tone-rose">
                      degraded
                    </span>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  const briefPanelContent = (
    <BriefPanel
      items={details?.items ?? []}
      loading={showSkeleton}
      savingItemId={savingItemId}
      onSave={saveBriefItem}
      onOpenExport={() => setExportOpen(true)}
    />
  );

  const rightPanelContent = (
    <section className="glass-card rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider tone-emerald">
            05 & 06 · Client & Verification
          </p>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Questions & Guardrail Log
          </h2>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-1">
        <button
          type="button"
          onClick={() => setRightTab("questions")}
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-all ${
            rightTab === "questions"
              ? "bg-emerald-500/15 tone-emerald"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <MessageSquareQuote className="h-3.5 w-3.5" />
          Questions
        </button>
        <button
          type="button"
          onClick={() => setRightTab("guardrail")}
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-all ${
            rightTab === "guardrail"
              ? "bg-emerald-500/15 tone-emerald"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Guardrail
        </button>
        <button
          type="button"
          onClick={() => setRightTab("audit")}
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-all ${
            rightTab === "audit"
              ? "bg-emerald-500/15 tone-emerald"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Audit ({details?.auditEvents.length ?? 0})
        </button>
      </div>

      {showSkeleton ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3"
            >
              <div className="skeleton-line h-3.5 w-1/2" />
              <div className="skeleton-line h-4 w-full" />
            </div>
          ))}
        </div>
      ) : rightTab === "questions" && details ? (
        <QuestionsPanel
          items={details.items}
          clientSlug={details.workspace.clientSlug}
          workspaceName={details.workspace.name}
        />
      ) : rightTab === "guardrail" ? (
        <div className="space-y-3">
          {guardrailLog ? (
            <div className="rounded-xl border border-emerald-500/30 bg-[var(--bg-input)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-xs font-bold tone-emerald">
                  Latest Verification Run
                </span>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tone-emerald">
                  {guardrailLog.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-2.5">
                  <span className="block font-mono text-[10px] text-[var(--text-muted)]">
                    Attempts
                  </span>
                  <strong className="font-display text-lg text-[var(--text-primary)]">
                    {guardrailLog.attempts}
                  </strong>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-2.5">
                  <span className="block font-mono text-[10px] text-[var(--text-muted)]">
                    Quotes Rejected
                  </span>
                  <strong className="font-display text-lg tone-amber">
                    {guardrailLog.quotesRejected}
                  </strong>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-2.5">
                  <span className="block font-mono text-[10px] text-[var(--text-muted)]">
                    Items Repaired
                  </span>
                  <strong className="font-display text-lg tone-cyan">
                    {guardrailLog.itemsRepaired}
                  </strong>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-2.5">
                  <span className="block font-mono text-[10px] text-[var(--text-muted)]">
                    Items Degraded
                  </span>
                  <strong className="font-display text-lg tone-rose">
                    {guardrailLog.itemsDegraded}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4 text-xs text-[var(--text-muted)]">
              Guardrail telemetry appears immediately after creating a workspace
              or clicking <strong>Re-run Analysis</strong>.
            </div>
          )}
        </div>
      ) : (
        <div className="grid max-h-[540px] gap-2.5 overflow-y-auto pr-1">
          {(details?.auditEvents.length ?? 0) === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No audit events recorded yet.
            </p>
          ) : (
            details!.auditEvents.map((event) => (
              <div
                key={event.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold tone-emerald">
                    {event.action}
                  </span>
                  <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                    {event.actor}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)]">
                  {new Date(event.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );

  return (
    <div className="relative min-h-screen">
      <div
        aria-hidden="true"
        className="saas-grid-bg pointer-events-none fixed inset-0 z-0"
      />
      <Navbar
        activeWorkspaceId={id}
        savedAt={details?.workspace.updatedAt ?? null}
        onWorkspaceRenamed={(_wid, newName) => {
          setDetails((cur) =>
            cur
              ? {
                  ...cur,
                  workspace: {
                    ...cur.workspace,
                    name: newName,
                    updatedAt: new Date().toISOString(),
                  },
                }
              : cur,
          );
        }}
      />

      <main className="relative z-10 mx-auto max-w-[1520px] px-4 py-6 sm:px-6">
        {recoveredFromLink ? (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs tone-emerald">
            <span>
              Workspace recovered from private link and saved to this browser.
              Keep your recovery link private — anyone with it can edit.
            </span>
            <button
              type="button"
              onClick={() => setRecoveredFromLink(false)}
              className="font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {error ? (
          <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm tone-rose">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void (retryAction === "analyze" ? analyze() : loadWorkspace())
                }
                className="rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/35"
              >
                Retry
              </button>
              {isBrokenWorkspace ? (
                <button
                  type="button"
                  onClick={removeUnavailableWorkspace}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold tone-rose"
                >
                  Remove unavailable workspace
                </button>
              ) : null}
              <Link
                to="/"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] no-underline"
              >
                Back Home
              </Link>
            </div>
          </section>
        ) : null}

        {conflictMessage ? (
          <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm tone-amber">
            <span>{conflictMessage}</span>
            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              Reload workspace
            </button>
          </section>
        ) : null}

        {details || loading ? (
          <div className="space-y-5">
            {/* Workspace Header + Recovery Link + Delete Now */}
            <header className="glass-panel rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <Link
                    to="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] no-underline transition-colors hover:text-emerald-400"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    All Workspaces
                  </Link>

                  {loading ? (
                    <div className="skeleton-line h-8 w-64" />
                  ) : (
                    <h1 className="font-display text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                      {details?.workspace.name}
                    </h1>
                  )}

                  {details ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-mono">
                        30-day retention · ID {details.workspace.id.slice(0, 8)}
                      </span>
                      {guardrailLog ? (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold tone-emerald">
                            <ShieldCheck className="h-3 w-3" />
                            Guardrail: {guardrailLog.status} (
                            {guardrailLog.attempts} attempt
                            {guardrailLog.attempts === 1 ? "" : "s"},{" "}
                            {guardrailLog.quotesRejected} rejected)
                          </span>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {/* Actions: Copy Private Link (P10), Export (P11), Re-run Analysis, Delete Now */}
                {details ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      title="Anyone with this private link can view and edit this workspace"
                      onClick={() => void copyPrivateRecoveryLink()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-emerald-500/45"
                    >
                      {copiedRecovery ? (
                        <>
                          <Check className="h-3.5 w-3.5 tone-emerald" />
                          Private link copied (anyone with link can edit)
                        </>
                      ) : (
                        <>
                          <KeyRound className="h-3.5 w-3.5 tone-cyan" />
                          Copy private link
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setExportOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-emerald-500/45"
                    >
                      <FileOutput className="h-3.5 w-3.5 tone-emerald" />
                      Export
                    </button>

                    <button
                      type="button"
                      disabled={analyzing || hasManualEdits}
                      title={
                        hasManualEdits
                          ? "Manual freelancer edits are preserved; re-analysis is available before manual edits."
                          : "Re-run extraction and quote guardrail on the original message"
                      }
                      onClick={() => void analyze()}
                      className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-3.5 w-3.5" />
                          Re-run Analysis
                        </>
                      )}
                    </button>

                    {confirmDeleteNow ? (
                      <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/10 px-2.5 py-1.5">
                        <span className="text-[11px] font-semibold tone-rose">
                          Delete now?
                        </span>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void handleDeleteNow()}
                          className="rounded-lg bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white"
                        >
                          {deleting ? "..." : "Yes"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteNow(false)}
                          className="text-[11px] text-[var(--text-secondary)]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteNow(true)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-rose-500/45 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete now
                      </button>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Scope Clarity Meter */}
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 tone-emerald" />
                    <span className="font-semibold text-[var(--text-primary)]">
                      Scope Clarity Meter:
                    </span>
                    <span className="font-mono font-bold tone-emerald">
                      {counters.confirmed} of {counters.all} confirmed (
                      {clarityPercent}%)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                    <span className="tone-emerald">
                      ● {counters.confirmed} Confirmed
                    </span>
                    <span className="tone-amber">
                      ● {counters.unclear} Unclear
                    </span>
                    <span className="tone-rose">
                      ● {counters.missing} Missing
                    </span>
                  </div>
                </div>

                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="bg-emerald-500 transition-all duration-500"
                    style={{
                      width: `${counters.all ? (counters.confirmed / counters.all) * 100 : 0}%`,
                    }}
                  />
                  <div
                    className="bg-amber-500 transition-all duration-500"
                    style={{
                      width: `${counters.all ? (counters.unclear / counters.all) * 100 : 0}%`,
                    }}
                  />
                  <div
                    className="bg-rose-500/70 transition-all duration-500"
                    style={{
                      width: `${counters.all ? (counters.missing / counters.all) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            </header>

            {/* P7 Degraded Mode Exact Banner */}
            {details?.workspace.degradedMode &&
            details.items.length === 10 &&
            details.items.every(
              (item) => item.bucket === "missing" && item.degraded,
            ) ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/45 bg-amber-500/12 p-4 text-xs font-semibold tone-amber">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  AI unavailable, all decisions marked To be confirmed — you can
                  still edit every field manually below.
                </span>
              </div>
            ) : null}

            {/* Phone Layout: 4 Tabs (Source, Audit, Brief, Questions) */}
            <div className="lg:hidden space-y-4">
              <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
                {(
                  [
                    { id: "source", label: "Source" },
                    { id: "audit", label: "Audit" },
                    { id: "brief", label: "Brief" },
                    { id: "questions", label: "Questions" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileTab(tab.id)}
                    className={`rounded-xl py-2 text-xs font-bold transition-all ${
                      mobileTab === tab.id
                        ? "bg-emerald-500/15 tone-emerald"
                        : "text-[var(--text-muted)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {mobileTab === "source" ? sourcePanelContent : null}
              {mobileTab === "audit" ? auditPanelContent : null}
              {mobileTab === "brief" ? briefPanelContent : null}
              {mobileTab === "questions" ? rightPanelContent : null}
            </div>

            {/* Desktop Layout: 3 Columns */}
            <div className="hidden gap-5 lg:grid lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-4">
                {sourcePanelContent}
                {auditPanelContent}
              </div>

              <div className="lg:col-span-4">{briefPanelContent}</div>

              <div className="lg:col-span-4">{rightPanelContent}</div>
            </div>
          </div>
        ) : null}
      </main>

      {details && id && editToken ? (
        <ExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          workspaceId={id}
          editToken={editToken}
          workspaceName={details.workspace.name}
          items={details.items}
          clientSlug={details.workspace.clientSlug}
        />
      ) : null}
    </div>
  );
}
