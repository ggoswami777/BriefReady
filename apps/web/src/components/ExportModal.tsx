import { useEffect, useState } from "react";
import type { BriefItem } from "@briefready/schema";
import { fetchWorkspaceExport } from "../lib/apiClient";
import type { ExportFormat } from "../lib/exportBrief";
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Loader2,
  MessageCircle,
  X,
} from "lucide-react";

type ExportModalProps = {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  editToken: string;
  workspaceName: string;
  items: BriefItem[];
  clientSlug: string;
};

const FORMAT_TABS: Array<{
  id: ExportFormat;
  label: string;
  icon: typeof FileText;
  extension: string;
}> = [
  { id: "markdown", label: "Notion Markdown (.md)", icon: FileCode2, extension: "md" },
  { id: "whatsapp", label: "WhatsApp / Chat", icon: MessageCircle, extension: "txt" },
  { id: "text", label: "Plain Text (.txt)", icon: FileText, extension: "txt" },
];

export function ExportModal({
  open,
  onClose,
  workspaceId,
  editToken,
  workspaceName,
  items,
  clientSlug,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>("markdown");
  const [content, setContent] = useState("");
  const [source, setSource] = useState<"backend" | "client">("client");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadExport() {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchWorkspaceExport(workspaceId, editToken, format, {
          workspaceName,
          items,
          clientSlug,
        });
        if (!cancelled) {
          setContent(result.content);
          setSource(result.source);
        }
      } catch (caughtError) {
        if (!cancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Could not load this export.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadExport();
    return () => {
      cancelled = true;
    };
  }, [
    open,
    format,
    workspaceId,
    editToken,
    workspaceName,
    items,
    clientSlug,
    retryCount,
  ]);

  if (!open) {
    return null;
  }

  const activeTab = FORMAT_TABS.find((t) => t.id === format)!;

  async function copyContent() {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function downloadFile() {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeName = workspaceName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    link.download = `${safeName || "briefready"}-brief.${activeTab.extension}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Export Brief"
    >
      <div className="animate-pop-in glass-card w-full max-w-2xl rounded-2xl p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider tone-emerald">
              Confirmed-Facts Export ({source === "backend" ? "API Export" : "Client Formatter"})
            </p>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Export Brief & Checklist
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close export modal"
            onClick={onClose}
            className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          {FORMAT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = format === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFormat(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "border-emerald-500/50 bg-emerald-500/15 tone-emerald"
                    : "border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          {loading ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)]">
              <Loader2 className="h-6 w-6 animate-spin tone-emerald" />
            </div>
          ) : error ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-center">
              <p className="text-sm tone-rose">{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-xs font-semibold tone-rose hover:bg-rose-500/10"
              >
                Retry export
              </button>
            </div>
          ) : (
            <pre className="max-h-80 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
              {content}
            </pre>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[var(--text-muted)]">
            Every unresolved decision exports safely as{" "}
            <code className="tone-amber">To be confirmed</code>.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={downloadFile}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-[var(--border-strong)]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .{activeTab.extension}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void copyContent()}
              className="btn-shimmer inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy to Clipboard
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
