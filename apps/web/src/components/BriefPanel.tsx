import { useState } from "react";
import {
  STANDARD_DECISIONS,
  renderItemValue,
  type BriefItem,
  type Bucket,
} from "@briefready/schema";
<<<<<<< HEAD
import {
  Check,
  CheckSquare,
  Copy,
  Edit3,
  FileOutput,
  ListChecks,
  Loader2,
  Square,
  X,
} from "lucide-react";

type BriefPanelProps = {
  items: BriefItem[];
  loading?: boolean;
=======

type BriefPanelProps = {
  items: BriefItem[];
>>>>>>> upstream/main
  savingItemId: string | null;
  onSave: (
    item: BriefItem,
    bucket: Bucket,
    value: string | null,
  ) => Promise<void>;
<<<<<<< HEAD
  onOpenExport?: () => void;
=======
>>>>>>> upstream/main
};

type EditorState = {
  bucket: Bucket;
  value: string;
<<<<<<< HEAD
  validationError: string | null;
};

const BUCKET_BADGE: Record<Bucket, string> = {
  confirmed: "border-emerald-500/35 bg-emerald-500/15 tone-emerald",
  unclear: "border-amber-500/35 bg-amber-500/15 tone-amber",
  missing: "border-slate-500/35 bg-slate-500/15 text-[var(--text-muted)]",
=======
>>>>>>> upstream/main
};

export function BriefPanel({
  items,
<<<<<<< HEAD
  loading = false,
  savingItemId,
  onSave,
  onOpenExport,
}: BriefPanelProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
=======
  savingItemId,
  onSave,
}: BriefPanelProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
>>>>>>> upstream/main

  const orderedItems = STANDARD_DECISIONS.map((category) =>
    items.find((item) => item.category === category),
  ).filter((item): item is BriefItem => item !== undefined);

  const deliverableItems = orderedItems.filter(
    (item) =>
      item.bucket === "confirmed" &&
      (item.category === "Deliverables and page count" ||
<<<<<<< HEAD
        item.category === "Key features" ||
        item.category === "Project type and goal"),
  );

  const completedChecklistCount = deliverableItems.filter(
    (item) => checkedIds[item.id],
  ).length;

=======
        item.category === "Key features"),
  );

>>>>>>> upstream/main
  function beginEditing(item: BriefItem) {
    setEditingItemId(item.id);
    setEditor({
      bucket: item.bucket,
      value: item.value ?? "",
<<<<<<< HEAD
      validationError: null,
=======
>>>>>>> upstream/main
    });
  }

  function cancelEditing() {
    setEditingItemId(null);
    setEditor(null);
  }

  async function saveItem(item: BriefItem) {
    if (!editor) {
      return;
    }

<<<<<<< HEAD
    const trimmed = editor.value.trim();
    if (editor.bucket === "confirmed" && !trimmed) {
      setEditor({
        ...editor,
        validationError: "Confirmed items require a non-empty value.",
      });
      return;
    }

    const value = editor.bucket === "confirmed" ? trimmed : null;
=======
    const value =
      editor.bucket === "confirmed" ? editor.value.trim() : null;

>>>>>>> upstream/main
    await onSave(item, editor.bucket, value);
    cancelEditing();
  }

<<<<<<< HEAD
  async function copyQuickBrief() {
    const lines = orderedItems.map(
      (item) => `${item.category}: ${renderItemValue(item)}`,
    );
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedBrief(true);
    window.setTimeout(() => setCopiedBrief(false), 1800);
  }

  return (
    <section className="glass-card flex flex-col rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider tone-emerald">
            03 · Confirmed-Only Output
          </p>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Editable Brief & Checklist
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || orderedItems.length === 0}
            onClick={() => void copyQuickBrief()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-emerald-500/40 hover:bg-emerald-500/10 disabled:opacity-50"
          >
            {copiedBrief ? (
              <>
                <Check className="h-3.5 w-3.5 tone-emerald" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Brief
              </>
            )}
          </button>

          {onOpenExport ? (
            <button
              type="button"
              disabled={loading || orderedItems.length === 0}
              onClick={onOpenExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold tone-emerald transition-all hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <FileOutput className="h-3.5 w-3.5" />
              Export
            </button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading brief">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3 space-y-2"
            >
              <div className="skeleton-line h-3.5 w-1/3" />
              <div className="skeleton-line h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : orderedItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-muted)] p-6 text-center text-xs text-[var(--text-muted)]">
          No brief decisions yet. Run analysis to populate all 10 standard
          project decisions.
        </div>
      ) : (
        <div className="grid max-h-[540px] gap-2.5 overflow-y-auto pr-1">
          {orderedItems.map((item) => {
            const editing = editingItemId === item.id;
            const saving = savingItemId === item.id;
            const unresolved = item.value === null;

            return (
              <article
                key={item.id}
                className={`rounded-xl border p-3 transition-all ${
                  editing
                    ? "border-emerald-500/50 bg-[var(--bg-input)] shadow-md"
                    : "border-[var(--border-subtle)] bg-[var(--bg-muted)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <strong className="text-xs font-semibold text-[var(--text-primary)]">
                    {item.category}
                  </strong>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      v{item.version} · {item.provenance}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${BUCKET_BADGE[item.bucket]}`}
                    >
                      {item.bucket}
                    </span>
                  </div>
                </div>

                {editing && editor ? (
                  <div className="mt-2 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        aria-label={`Bucket for ${item.category}`}
                        value={editor.bucket}
                        onChange={(event) =>
                          setEditor({
                            ...editor,
                            bucket: event.target.value as Bucket,
                            validationError: null,
                          })
                        }
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none focus:border-emerald-500"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="unclear">Unclear</option>
                        <option value="missing">Missing</option>
                      </select>

                      <input
                        type="text"
                        value={editor.value}
                        disabled={editor.bucket !== "confirmed"}
                        placeholder={
                          editor.bucket === "confirmed"
                            ? "Enter confirmed decision..."
                            : "Unresolved fields render as To be confirmed"
                        }
                        onChange={(event) =>
                          setEditor({
                            ...editor,
                            value: event.target.value,
                            validationError: null,
                          })
                        }
                        className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-emerald-500 disabled:opacity-50"
                      />
                    </div>

                    {editor.validationError ? (
                      <p className="text-xs font-medium tone-rose">
                        {editor.validationError}
                      </p>
                    ) : null}

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={cancelEditing}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3 w-3" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void saveItem(item)}
                        className="btn-shimmer inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 disabled:opacity-60"
                      >
                        {saving ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Saving
                          </>
                        ) : (
                          <>
                            <Check className="h-3 w-3" />
                            Save
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p
                      className={`flex-1 text-xs sm:text-[13px] ${
                        unresolved
                          ? "rounded-lg border border-dashed border-[var(--border-subtle)] px-2.5 py-1.5 font-mono text-[var(--text-muted)]"
                          : "font-medium text-[var(--text-primary)]"
                      }`}
                    >
                      {renderItemValue(item)}
                    </p>
                    <button
                      type="button"
                      onClick={() => beginEditing(item)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-emerald-500/40 hover:text-[var(--text-primary)]"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Deliverables Checklist (Section 8 #04) */}
      <section className="mt-4 border-t border-[var(--border-subtle)] pt-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 tone-emerald" />
            <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
              04 · Deliverables Checklist
            </h3>
          </div>
          {deliverableItems.length > 0 ? (
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {completedChecklistCount}/{deliverableItems.length} checked
            </span>
          ) : null}
        </div>

        {deliverableItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3 text-xs text-[var(--text-muted)]">
            Confirm deliverables, project goal, or key features to populate
            your editable checklist.
          </div>
        ) : (
          <ul className="space-y-1.5">
            {deliverableItems.map((item) => {
              const checked = Boolean(checkedIds[item.id]);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setCheckedIds((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                    className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                      checked
                        ? "border-emerald-500/30 bg-emerald-500/10 text-[var(--text-muted)] line-through"
                        : "border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 tone-emerald" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    )}
                    <span>
                      <strong className="mr-1.5 font-semibold tone-emerald">
                        {item.category}:
                      </strong>
                      {item.value}
                    </span>
                  </button>
                </li>
              );
            })}
=======
  return (
    <section className="panel brief-panel">
      <div className="panel-title-row">
        <h2>Brief & Checklist</h2>
        <button
          type="button"
          onClick={async () => {
            const lines = orderedItems.map(
              (item) =>
                `${item.category}: ${renderItemValue(item)}`,
            );

            await navigator.clipboard.writeText(lines.join("\n"));
          }}
        >
          Copy Brief
        </button>
      </div>

      <div className="brief-fields">
        {orderedItems.map((item) => {
          const editing = editingItemId === item.id;
          const saving = savingItemId === item.id;

          return (
            <article className="brief-field" key={item.id}>
              <strong>{item.category}</strong>

              {editing && editor ? (
                <div className="brief-editor">
                  <select
                    value={editor.bucket}
                    onChange={(event) =>
                      setEditor({
                        ...editor,
                        bucket: event.target.value as Bucket,
                      })
                    }
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="unclear">Unclear</option>
                    <option value="missing">Missing</option>
                  </select>

                  <input
                    type="text"
                    value={editor.value}
                    disabled={editor.bucket !== "confirmed"}
                    placeholder="Confirmed value"
                    onChange={(event) =>
                      setEditor({
                        ...editor,
                        value: event.target.value,
                      })
                    }
                  />

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveItem(item)}
                  >
                    {saving ? "Saving" : "Save"}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={cancelEditing}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="brief-readonly">
                  <p
                    className={
                      item.value === null
                        ? "brief-unresolved"
                        : "brief-value"
                    }
                  >
                    {renderItemValue(item)}
                  </p>

                  <span className={`badge badge-${item.bucket}`}>
                    {item.bucket}
                  </span>

                  <button
                    type="button"
                    onClick={() => beginEditing(item)}
                  >
                    Edit
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <section className="checklist">
        <h3>Deliverables Checklist</h3>

        {deliverableItems.length === 0 ? (
          <p className="state state-empty">
            Confirm deliverables or key features to create checklist entries.
          </p>
        ) : (
          <ul>
            {deliverableItems.map((item) => (
              <li key={item.id}>
                <label>
                  <input type="checkbox" />
                  {item.value}
                </label>
              </li>
            ))}
>>>>>>> upstream/main
          </ul>
        )}
      </section>
    </section>
  );
<<<<<<< HEAD
}
=======
}
>>>>>>> upstream/main
