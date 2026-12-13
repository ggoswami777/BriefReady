import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  Check,
  ChevronDown,
  Edit3,
  Layers,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import {
  checkApiHealth,
  deleteWorkspace,
  isMockMode,
  renameWorkspace,
  setMockModeOverride,
  type ApiHealthStatus,
} from "../lib/apiClient";
import {
  MAX_WORKSPACES_PER_DEVICE,
  readWorkspaceIndex,
  removeWorkspaceFromIndex,
  type DeviceWorkspace,
} from "../lib/workspaceIndex";

type NavbarProps = {
  clientOnly?: boolean;
  activeWorkspaceId?: string;
  savedAt?: string | null;
  onModeChange?: () => void;
  onWorkspaceRenamed?: (id: string, name: string) => void;
  onWorkspaceDeleted?: (id: string) => void;
};

export function Navbar({
  clientOnly = false,
  activeWorkspaceId,
  savedAt,
  onModeChange,
  onWorkspaceRenamed,
  onWorkspaceDeleted,
}: NavbarProps) {
  const navigate = useNavigate();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      return window.localStorage.getItem("briefready:theme") === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  });
  const [health, setHealth] = useState<ApiHealthStatus | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [mockActive, setMockActive] = useState(isMockMode());

  // P10 Left-side Workspace Switcher state
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [workspaces, setWorkspaces] = useState<DeviceWorkspace[]>(() =>
    readWorkspaceIndex(),
  );
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [switcherError, setSwitcherError] = useState<string | null>(null);
  const [retryWorkspaceAction, setRetryWorkspaceAction] = useState<
    | { type: "rename"; workspace: DeviceWorkspace }
    | { type: "delete"; workspace: DeviceWorkspace }
    | null
  >(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem("briefready:theme", theme);
    } catch {
      return;
    }
  }, [theme]);

  useEffect(() => {
    setWorkspaces(readWorkspaceIndex());
  }, [activeWorkspaceId, switcherOpen]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setSwitcherOpen(false);
        setConfirmDeleteId(null);
        setRenamingId(null);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  async function refreshHealth() {
    setCheckingHealth(true);
    const result = await checkApiHealth();
    setHealth(result);
    setCheckingHealth(false);
  }

  useEffect(() => {
    if (!clientOnly) {
      void refreshHealth();
    }
  }, [clientOnly]);

  function toggleDemoMode() {
    const next = !mockActive;
    setMockModeOverride(next);
    setMockActive(next);
    onModeChange?.();
  }

  async function handleSaveRename(ws: DeviceWorkspace) {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setSwitcherError("Workspace name cannot be empty.");
      return;
    }
    setSwitcherError(null);
    setRetryWorkspaceAction(null);
    try {
      await renameWorkspace(ws.id, ws.editToken, trimmed);
      setWorkspaces(readWorkspaceIndex());
      setRenamingId(null);
      onWorkspaceRenamed?.(ws.id, trimmed);
    } catch (caughtError) {
      setRetryWorkspaceAction({ type: "rename", workspace: ws });
      setSwitcherError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not rename this workspace.",
      );
    }
  }

  async function handleDelete(ws: DeviceWorkspace) {
    setSwitcherError(null);
    setRetryWorkspaceAction(null);
    try {
      await deleteWorkspace(ws.id, ws.editToken);
    } catch (caughtError) {
      setRetryWorkspaceAction({ type: "delete", workspace: ws });
      setSwitcherError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not delete this workspace.",
      );
      return;
    }
    setWorkspaces(readWorkspaceIndex());
    setConfirmDeleteId(null);
    onWorkspaceDeleted?.(ws.id);
    if (activeWorkspaceId === ws.id) {
      setSwitcherOpen(false);
      navigate("/");
    }
  }

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const filteredWorkspaces = workspaces.filter((w) =>
    w.name.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: Brand + Left-Side Workspace Switcher (P10 / Section 8) */}
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/"
            className="group flex items-center gap-2.5 no-underline"
          >
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/20 to-cyan-500/15 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
              <Layers className="h-5 w-5 tone-emerald" />
            </span>
            <span className="flex flex-col">
              <span className="font-display text-base font-extrabold tracking-tight text-[var(--text-primary)]">
                Brief<span className="tone-emerald">Ready</span>
              </span>
              <span className="text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
                From Vague to Ready
              </span>
            </span>
          </Link>

          {!clientOnly ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((open) => !open)}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-[var(--border-strong)]"
              >
                <span className="max-w-[140px] truncate sm:max-w-[190px]">
                  {activeWorkspace ? activeWorkspace.name : "Workspaces"}
                </span>
                <span className="rounded-full bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                  {workspaces.length}/{MAX_WORKSPACES_PER_DEVICE}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform ${
                    switcherOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {switcherOpen ? (
                <div className="animate-pop-in glass-panel absolute left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl p-3 shadow-2xl">
                  {switcherError ? (
                    <div
                      role="alert"
                      className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs tone-rose"
                    >
                      <span>{switcherError}</span>
                      {retryWorkspaceAction ? (
                        <button
                          type="button"
                          onClick={() =>
                            retryWorkspaceAction.type === "rename"
                              ? void handleSaveRename(
                                  retryWorkspaceAction.workspace,
                                )
                              : void handleDelete(
                                  retryWorkspaceAction.workspace,
                                )
                          }
                          className="shrink-0 rounded border border-rose-500/35 px-2 py-1 font-semibold hover:bg-rose-500/10"
                        >
                          Retry
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5">
                    <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search workspaces..."
                      className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                    />
                  </div>

                  <div className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
                    {filteredWorkspaces.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                        {workspaces.length === 0
                          ? "No saved workspaces yet on this device."
                          : "No matching workspaces."}
                      </p>
                    ) : (
                      filteredWorkspaces.map((ws) => {
                        const isRenaming = renamingId === ws.id;
                        const isConfirmingDelete = confirmDeleteId === ws.id;
                        const isCurrent = ws.id === activeWorkspaceId;

                        return (
                          <div
                            key={ws.id}
                            className={`rounded-xl border p-2 transition-colors ${
                              isCurrent
                                ? "border-emerald-500/50 bg-emerald-500/10"
                                : "border-[var(--border-subtle)] bg-[var(--bg-muted)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            {isRenaming ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renameValue}
                                  autoFocus
                                  onChange={(e) => setRenameValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      void handleSaveRename(ws);
                                    } else if (e.key === "Escape") {
                                      setRenamingId(null);
                                    }
                                  }}
                                  className="min-w-0 flex-1 rounded-lg border border-emerald-500/50 bg-[var(--bg-input)] px-2 py-1 text-xs text-[var(--text-primary)] outline-none"
                                />
                                <button
                                  type="button"
                                  aria-label="Confirm rename"
                                  onClick={() => void handleSaveRename(ws)}
                                  className="rounded-lg bg-emerald-500 p-1 text-slate-950 hover:bg-emerald-400"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Cancel rename"
                                  onClick={() => setRenamingId(null)}
                                  className="rounded-lg border border-[var(--border-subtle)] p-1 text-[var(--text-muted)]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : isConfirmingDelete ? (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold tone-rose">
                                  Delete this workspace?
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(ws)}
                                    className="rounded-lg bg-rose-500 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-400"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-[11px] text-[var(--text-secondary)]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSwitcherOpen(false);
                                    navigate(`/w/${ws.id}`);
                                  }}
                                  className="min-w-0 flex-1 text-left"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                      {ws.name}
                                    </span>
                                    {ws.unavailable ? (
                                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tone-rose">
                                        unavailable
                                      </span>
                                    ) : null}
                                  </div>
                                  <span className="block font-mono text-[10px] text-[var(--text-muted)]">
                                    {new Date(ws.lastOpened).toLocaleDateString()}
                                  </span>
                                </button>

                                <div className="flex items-center gap-1">
                                  {!ws.unavailable ? (
                                    <button
                                      type="button"
                                      title="Rename workspace"
                                      onClick={() => {
                                        setRenamingId(ws.id);
                                        setRenameValue(ws.name);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    title={
                                      ws.unavailable
                                        ? "Remove unavailable workspace"
                                        : "Delete workspace"
                                    }
                                    onClick={() => {
                                      if (ws.unavailable) {
                                        removeWorkspaceFromIndex(ws.id);
                                        setWorkspaces(readWorkspaceIndex());
                                      } else {
                                        setConfirmDeleteId(ws.id);
                                        setRenamingId(null);
                                      }
                                    }}
                                    className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-400"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2.5">
                    {workspaces.length >= MAX_WORKSPACES_PER_DEVICE ? (
                      <p className="px-2 py-2 text-center text-xs text-[var(--text-muted)]">
                        Device limit reached. Remove a workspace to create
                        another.
                      </p>
                    ) : (
                      <Link
                        to="/#workspace-launcher"
                        onClick={() => setSwitcherOpen(false)}
                        className="btn-shimmer flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 no-underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        New workspace
                      </Link>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Right: Nav links, Saved timestamp (P11), API status, Theme Toggle */}
        {!clientOnly ? (
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {savedAt ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold tone-emerald">
                <Check className="h-3 w-3" />
                Saved · {new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            ) : null}

            <nav className="hidden items-center gap-5 text-sm font-medium text-[var(--text-secondary)] md:flex">
              <a
                href="/#workspace-launcher"
                className="transition-colors hover:text-[var(--text-primary)]"
              >
                Try Tool
              </a>
              <a
                href="/#workflow"
                className="transition-colors hover:text-[var(--text-primary)]"
              >
                Workflow
              </a>
              <a
                href="/#guardrail"
                className="transition-colors hover:text-[var(--text-primary)]"
              >
                Guardrail
              </a>
            </nav>

            {/* Live API Connection Pill */}
            <div className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs">
              {mockActive ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <span className="font-medium tone-amber">Demo Mode</span>
                </>
              ) : health?.ok ? (
                <>
                  <span className="relative h-2 w-2 rounded-full bg-emerald-400 text-emerald-400 pulse-dot" />
                  <span className="font-medium tone-emerald">API Live</span>
                  {health.latencyMs !== undefined ? (
                    <span className="hidden font-mono text-[10px] text-[var(--text-muted)] sm:inline">
                      {health.latencyMs}ms
                    </span>
                  ) : null}
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 tone-rose" />
                  <span className="font-medium tone-rose">API Offline</span>
                </>
              )}

              <button
                type="button"
                title="Re-check backend connection"
                onClick={() => void refreshHealth()}
                className="ml-0.5 rounded-full p-0.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              >
                <RefreshCw
                  className={`h-3 w-3 ${checkingHealth ? "animate-spin" : ""}`}
                />
              </button>

              {!health?.ok || mockActive ? (
                <button
                  type="button"
                  onClick={toggleDemoMode}
                  className="ml-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-emerald-500/40 hover:text-[var(--text-primary)]"
                >
                  {mockActive ? "Use Live API" : "Try Demo"}
                </button>
              ) : null}
            </div>

            <button
              type="button"
              aria-label="Toggle color theme"
              title={
                theme === "dark" ? "Switch to Light theme" : "Switch to Dark theme"
              }
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className="flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition-all hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-cyan-600" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium tone-emerald">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>No Login Required</span>
              <Activity className="hidden h-3 w-3 sm:inline" />
            </div>

            <button
              type="button"
              aria-label="Toggle color theme"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-cyan-600" />
              )}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
