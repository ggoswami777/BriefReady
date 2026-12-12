import { useEffect, useState } from "react";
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
  type WorkspaceDetails,
} from "./lib/apiClient";
import {
  getWorkspaceToken,
  readWorkspaceIndex,
  rememberWorkspace,
  type DeviceWorkspace,
} from "./lib/workspaceIndex";

function AppHeader() {
  const workspaces = readWorkspaceIndex();

  return (
    <header className="app-header">
      <Link className="app-brand" to="/">
        BriefReady
      </Link>

      <nav aria-label="Workspace navigation">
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
    </header>
  );
}

function HomePage() {
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<DeviceWorkspace[]>(
    readWorkspaceIndex(),
  );
  const [creatingFixtureId, setCreatingFixtureId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  async function createFromFixture(fixtureId: string) {
    const fixture = getSampleFixtures().find((item) => item.id === fixtureId);

    if (!fixture) {
      setError("The selected sample fixture is unavailable.");
      return;
    }

    setCreatingFixtureId(fixtureId);
    setError(null);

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

      setWorkspaces(readWorkspaceIndex());
      navigate(`/w/${response.workspace.id}`);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not create a workspace.",
      );
    } finally {
      setCreatingFixtureId(null);
    }
  }

  return (
    <>
      <AppHeader />

      <main className="page">
        <section>
          <h1>Workspaces</h1>
          <p>
            {isMockMode()
              ? "Mock mode is active. Choose a sample request to create a local workspace."
              : "Choose a sample request to create a workspace through the API."}
          </p>
        </section>

        {error ? <p className="state state-error">{error}</p> : null}

        <section>
          <h2>New workspace</h2>

          <div className="stack">
            {getSampleFixtures().map((fixture) => (
              <button
                key={fixture.id}
                type="button"
                disabled={creatingFixtureId !== null}
                onClick={() => createFromFixture(fixture.id)}
              >
                {creatingFixtureId === fixture.id
                  ? "Creating workspace"
                  : `Use sample: ${fixture.title}`}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2>Saved on this device</h2>

          {workspaces.length === 0 ? (
            <p className="state state-empty">
              No workspace is stored on this device yet.
            </p>
          ) : (
            <ul className="plain-list">
              {workspaces.map((workspace) => (
                <li key={workspace.id}>
                  <Link to={`/w/${workspace.id}`}>{workspace.name}</Link>
                  <span>{new Date(workspace.lastOpened).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

function WorkspaceShell() {
  const { id } = useParams();
  const [workspace, setWorkspace] = useState<WorkspaceDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadWorkspace() {
    if (!id) {
      setError("Workspace id is missing.");
      setLoading(false);
      return;
    }

    const editToken = getWorkspaceToken(id);

    if (!editToken) {
      setError("This workspace needs a valid private edit link or saved token.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const details = await getWorkspace(id, editToken);

      setWorkspace(details);

      rememberWorkspace({
        id: details.workspace.id,
        name: details.workspace.name,
        editToken,
        clientSlug: details.workspace.clientSlug,
        lastOpened: new Date().toISOString(),
      });
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not load this workspace.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWorkspace();
  }, [id]);

  return (
    <>
      <AppHeader />

      <main className="page">
        {loading ? (
          <p className="state state-loading">Loading workspace.</p>
        ) : null}

        {error ? (
          <section className="state state-error">
            <p>{error}</p>
            <button type="button" onClick={() => void loadWorkspace()}>
              Retry
            </button>
          </section>
        ) : null}

        {workspace ? (
          <>
            <section>
              <h1>{workspace.workspace.name}</h1>
              <p>
                {isMockMode()
                  ? "Mock workspace loaded."
                  : "Workspace loaded from the API."}
              </p>
            </section>

            {workspace.workspace.degradedMode ? (
              <p className="state state-degraded">
                AI analysis is degraded. All unresolved decisions remain To be
                confirmed.
              </p>
            ) : null}

            <section className="workspace-shell">
              <div>
                <h2>Source</h2>
                <p>P4 adds the source message, highlights, and Run Analysis.</p>
              </div>

              <div>
                <h2>Audit</h2>
                <p>P4 adds confirmed, unclear, and missing audit cards.</p>
              </div>

              <div>
                <h2>Brief</h2>
                <p>P5 adds editable brief fields and the checklist.</p>
              </div>

              <div>
                <h2>Questions</h2>
                <p>P8 and P9 add questions and the clarification workflow.</p>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </>
  );
}

function ClarifyPage() {
  const { slug } = useParams();

  return (
    <main className="page">
      <h1>Client clarification</h1>
      <p>Clarification link: {slug ?? "missing"}</p>
      <p className="state state-empty">
        P1 only provides this route. The client question form is implemented
        later.
      </p>
      <Link to="/">Back to BriefReady</Link>
    </main>
  );
}

function NotFoundPage() {
  return (
    <main className="page">
      <h1>Page not found</h1>
      <Link to="/">Go to workspaces</Link>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/w/:id" element={<WorkspaceShell />} />
        <Route path="/clarify/:slug" element={<ClarifyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}