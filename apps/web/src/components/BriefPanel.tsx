import { useState } from "react";
import {
  STANDARD_DECISIONS,
  renderItemValue,
  type BriefItem,
  type Bucket,
} from "@briefready/schema";

type BriefPanelProps = {
  items: BriefItem[];
  savingItemId: string | null;
  onSave: (
    item: BriefItem,
    bucket: Bucket,
    value: string | null,
  ) => Promise<void>;
};

type EditorState = {
  bucket: Bucket;
  value: string;
};

export function BriefPanel({
  items,
  savingItemId,
  onSave,
}: BriefPanelProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);

  const orderedItems = STANDARD_DECISIONS.map((category) =>
    items.find((item) => item.category === category),
  ).filter((item): item is BriefItem => item !== undefined);

  const deliverableItems = orderedItems.filter(
    (item) =>
      item.bucket === "confirmed" &&
      (item.category === "Deliverables and page count" ||
        item.category === "Key features"),
  );

  function beginEditing(item: BriefItem) {
    setEditingItemId(item.id);
    setEditor({
      bucket: item.bucket,
      value: item.value ?? "",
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

    const value =
      editor.bucket === "confirmed" ? editor.value.trim() : null;

    await onSave(item, editor.bucket, value);
    cancelEditing();
  }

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
          </ul>
        )}
      </section>
    </section>
  );
}