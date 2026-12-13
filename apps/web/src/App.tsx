<<<<<<< HEAD
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ClarifyPage } from "./pages/ClarifyPage";
import { HomePage } from "./pages/HomePage";
import { WorkspacePage } from "./pages/WorkspacePage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/w/:id" element={<WorkspacePage />} />
        <Route path="/clarify/:slug" element={<ClarifyPage />} />
      </Routes>
    </BrowserRouter>
  );
}
=======
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  createWorkspace,
  getSampleFixtures,
  getWorkspace,
  isMockMode,
  runWorkspaceAnalysis,
  type WorkspaceDetails,
} from "./lib/apiClient";
import {
  getWorkspaceToken,
  readWorkspaceIndex,
  rememberWorkspace,
} from "./lib/workspaceIndex";
import type { BriefItem, Bucket } from "@briefready/schema";
import { BriefPanel } from "./components/BriefPanel";
import {
  WorkspaceItemConflictError,
  updateWorkspaceItem,
} from "./lib/apiClient";

type AuditFilter = "all" | "confirmed" | "unclear" | "missing";

function AppHeader({ client }: { client?: boolean }) {
  const workspaces = readWorkspaceIndex();

  return (
    <header className="app-header">
      <Link className="app-brand" to="/">
        BriefReady
      </Link>

      {!client ? (
        <nav className="app-nav">
          <Link to="/">Workspaces</Link>

          {workspaces.length > 0 ? (
            <select
              aria-label="Switch workspace"
              defaultValue=""
              onChange={(event) => {
                if (event.target.value) {
                  window.location.assign(`/w/${event.target.value}`);
                }
              }}
            >
              <option value="" disabled>
                Switch workspace
              </option>
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          ) : null}
        </nav>
      ) : null}
    </header>
  );
}

function HomePage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  async function createFromFixture(fixtureId: string) {
    const fixture = getSampleFixtures().find((item) => item.id === fixtureId);

    if (!fixture) {
      setError("The selected sample is unavailable.");
      return;
    }

    try {
      const response = await createWorkspace({
        name: fixture.title,
        rawText: fixture.rawText,
      });

      rememberWorkspace({
        id: response.workspace.id,
        name: response.workspace.name,
        editToken: response.editToken,
        clientSlug: response.clientSlug,
        lastOpened: new Date().toISOString(),
      });

      navigate(`/w/${response.workspace.id}`);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not create workspace.",
      );
    }
  }

  return (
    <>
      <AppHeader />
      <main className="page">
        <h1>Workspaces</h1>
        <p>{isMockMode() ? "Mock mode active." : "Live API mode active."}</p>

        {error ? <p className="state state-error">{error}</p> : null}

        <section className="stack">
          <h2>New workspace</h2>
          {getSampleFixtures().map((fixture) => (
            <button
              key={fixture.id}
              type="button"
              onClick={() => void createFromFixture(fixture.id)}
            >
              Use sample: {fixture.title}
            </button>
          ))}
        </section>
      </main>
    </>
  );
}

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

function WorkspacePage() {
  const { id } = useParams();
  const sourceRef = useRef<HTMLDivElement>(null);
  const [details, setDetails] = useState<WorkspaceDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<AuditFilter>("all");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);

  const editToken = id ? getWorkspaceToken(id) : null;

  async function loadWorkspace() {
    if (!id || !editToken) {
      setLoading(false);
      setError("A valid private edit token is required.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const loaded = await getWorkspace(id, editToken);
      setDetails(loaded);

      rememberWorkspace({
        id: loaded.workspace.id,
        name: loaded.workspace.name,
        editToken,
        clientSlug: loaded.workspace.clientSlug,
        lastOpened: new Date().toISOString(),
      });
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not load workspace.",
      );
    } finally {
      setLoading(false);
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

  useEffect(() => {
    void loadWorkspace();
  }, [id]);

  async function analyze() {
    if (!id || !editToken) {
      setError("A valid private edit token is required.");
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const analyzed = await runWorkspaceAnalysis(id, editToken);

      setDetails({
        workspace: analyzed.workspace,
        items: analyzed.items,
        auditEvents: analyzed.auditEvents,
      });
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : "Analysis failed.",
      );
    } finally {
      setAnalyzing(false);
    }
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

  const visibleItems = useMemo(() => {
    const items = details?.items ?? [];

    return filter === "all"
      ? items
      : items.filter((item) => item.bucket === filter);
  }, [details, filter]);

  function selectItem(itemId: string) {
    const item = details?.items.find((candidate) => candidate.id === itemId);

    if (!item) {
      return;
    }

    setSelectedItemId(itemId);
    setFilter(item.bucket);

    window.setTimeout(() => {
      const card = document.getElementById(`audit-${itemId}`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.focus();
    }, 0);
  }

  function renderSource() {
    if (!details) {
      return null;
    }

    const rawText = details.workspace.rawText;
    const spans = details.items
      .map((item) => ({
        item,
        span: getSpan(rawText, item.quote, item.quoteStart, item.quoteEnd),
      }))
      .filter(
        (
          candidate,
        ): candidate is {
          item: (typeof details.items)[number];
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
          className={`source-highlight source-${item.bucket} ${
            selectedItemId === item.id ? "is-selected" : ""
          }`}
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

  if (loading) {
    return (
      <>
        <AppHeader />
        <main className="page">
          <p className="state state-loading">Loading workspace.</p>
        </main>
      </>
    );
  }

  return (
    <>
      <AppHeader />
      <main className="workspace-page">
        {error ? (
          <section className="state state-error">
            <p>{error}</p>
            <button type="button" onClick={() => void loadWorkspace()}>
              Retry
            </button>
          </section>
        ) : null}

        {conflictMessage ? (
          <section className="state state-error">
            <p>{conflictMessage}</p>
            <button type="button" onClick={() => void loadWorkspace()}>
              Reload workspace
            </button>
          </section>
        ) : null}

        {details ? (
          <>
            <header className="workspace-title">
              <div>
                <p className="eyebrow">Workspace</p>
                <h1>{details.workspace.name}</h1>
              </div>

              <button
                type="button"
                disabled={analyzing}
                onClick={() => void analyze()}
              >
                {analyzing ? "Analyzing" : "Run Analysis"}
              </button>
            </header>

            {details.workspace.degradedMode ? (
              <p className="state state-degraded">
                AI analysis is degraded. Unresolved decisions remain To be
                confirmed.
              </p>
            ) : null}

            <section className="workspace-grid">
              <section className="panel source-panel">
                <h2>Source</h2>
                <div className="source-text" ref={sourceRef}>
                  {renderSource()}
                </div>
              </section>

              <section className="panel audit-panel">
                <h2>Audit</h2>

                <div className="audit-tabs">
                  {(["all", "confirmed", "unclear", "missing"] as const).map(
                    (bucket) => (
                      <button
                        key={bucket}
                        type="button"
                        className={filter === bucket ? "is-active" : ""}
                        onClick={() => setFilter(bucket)}
                      >
                        {bucket} ({counters[bucket]})
                      </button>
                    ),
                  )}
                </div>

                <div className="audit-cards">
                  {visibleItems.map((item) => (
                    <article
                      key={item.id}
                      id={`audit-${item.id}`}
                      tabIndex={-1}
                      className={`audit-card ${
                        selectedItemId === item.id ? "is-selected" : ""
                      }`}
                      onClick={() => {
                        setSelectedItemId(item.id);
                        document
                          .getElementById(`source-${item.id}`)
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "center",
                          });
                      }}
                    >
                      <div className="card-row">
                        <strong>{item.category}</strong>
                        <span className={`badge badge-${item.bucket}`}>
                          {item.bucket}
                        </span>
                      </div>

                      <p>{item.value ?? "To be confirmed"}</p>

                      {item.quote ? (
                        <blockquote>{item.quote}</blockquote>
                      ) : (
                        <small>No quote in the client message.</small>
                      )}

                      <div className="card-row">
                        <span className="badge">{item.provenance}</span>
                        {item.degraded ? (
                          <span className="badge badge-degraded">degraded</span>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <BriefPanel
                items={details.items}
                savingItemId={savingItemId}
                onSave={saveBriefItem}
              />

              <section className="panel placeholder-panel">
                <h2>Questions</h2>
                <p>P8/P9 add deterministic questions and the client form.</p>
              </section>
            </section>
          </>
        ) : null}
      </main>
    </>
  );
}

function ClarifyPage() {
  return (
    <>
      <AppHeader client />
      <main className="page">
        <h1>Client clarification</h1>
        <p className="state state-empty">
          Client questions are added in P9. This route intentionally has no
          workspace switcher.
        </p>
      </main>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/w/:id" element={<WorkspacePage />} />
        <Route path="/clarify/:slug" element={<ClarifyPage />} />
      </Routes>
    </BrowserRouter>
  );
}
>>>>>>> upstream/main
