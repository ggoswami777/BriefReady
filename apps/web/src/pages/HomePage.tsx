import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { STANDARD_DECISIONS } from "@briefready/schema";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  FileCheck2,
  HelpCircle,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import {
  CountUpMetric,
  RevealBlock,
  SpotlightCard,
  TypewriterMorph,
} from "../components/AnimatedText";
import { HeroDemoSimulator } from "../components/HeroDemoSimulator";
import { Navbar } from "../components/Navbar";
import {
  createWorkspace,
  getSampleFixtures,
  isMockMode,
  setMockModeOverride,
} from "../lib/apiClient";
import {
  MAX_WORKSPACES_PER_DEVICE,
  readWorkspaceIndex,
  rememberWorkspace,
  removeWorkspaceFromIndex,
  type DeviceWorkspace,
} from "../lib/workspaceIndex";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Paste client chat",
    detail:
      "Drop raw WhatsApp, Slack, or email text — English, Hinglish, or Devanagari.",
  },
  {
    step: "02",
    title: "Extract & quote-check",
    detail:
      "AI returns structured JSON; our code checks every quote character-for-character.",
  },
  {
    step: "03",
    title: "Sort into 3 buckets",
    detail:
      "Confirmed facts, vague/unclear phrases, and missing standard decisions.",
  },
  {
    step: "04",
    title: "Confirmed-only brief",
    detail:
      "Unverified or open fields never get guessed — they render as To be confirmed.",
  },
  {
    step: "05",
    title: "Prioritised questions",
    detail:
      "Deterministic open questions sorted by impact with neutral Option Guides.",
  },
  {
    step: "06",
    title: "Share client link",
    detail:
      "Send one private phone-friendly link or copy WhatsApp-ready bullet text.",
  },
  {
    step: "07",
    title: "Client answers once",
    detail:
      "Clients answer only unresolved items with zero login and zero workspace leak.",
  },
  {
    step: "08",
    title: "Edit & export",
    detail:
      "Refine inline with optimistic locking and export to Markdown, Text, or WhatsApp.",
  },
];

const GUARDRAIL_STAGES = [
  {
    id: "llm",
    title: "1. LLM JSON",
    subtitle: "Structured extraction",
    description:
      "The model parses the untrusted client message into all 10 standard project decisions using strict JSON Schema.",
    status: "Untrusted Output",
    tone: "tone-cyan border-cyan-500/30 bg-cyan-500/10",
  },
  {
    id: "zod",
    title: "2. Zod Schema",
    subtitle: "Type & bucket rules",
    description:
      "Validates all 10 categories exist once, confirmed has a value + quote, unclear has value = null, and vague words like 'modern' or 'ASAP' are forced to Unclear.",
    status: "Contract Check",
    tone: "tone-emerald border-emerald-500/30 bg-emerald-500/10",
  },
  {
    id: "quote",
    title: "3. Quote Verifier",
    subtitle: "Exact substring match",
    description:
      "Normalizes whitespace & smart punctuation with character offset tracking to verify every quote exists verbatim in the client's original message.",
    status: "Zero Hallucination",
    tone: "tone-emerald border-emerald-500/30 bg-emerald-500/10",
  },
  {
    id: "repair",
    title: "4. Repair Loop",
    subtitle: "Up to 2 auto-retries",
    description:
      "If any quote is paraphrased or JSON fails validation, exact error paths are sent back to the model for targeted self-repair.",
    status: "Self-Healing",
    tone: "tone-amber border-amber-500/30 bg-amber-500/10",
  },
  {
    id: "fallback",
    title: "5. Safe Fallback",
    subtitle: "To be confirmed",
    description:
      "If repair still fails or the LLM times out, BriefReady never guesses — affected fields safely degrade to Missing / To be confirmed.",
    status: "Guaranteed Safe",
    tone: "tone-rose border-rose-500/30 bg-rose-500/10",
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const fixtures = getSampleFixtures();

  const [projectName, setProjectName] = useState("");
  const [rawText, setRawText] = useState("");
  const [sampleIndex, setSampleIndex] = useState(0);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeStageId, setActiveStageId] = useState<string>("quote");
  const [recentWorkspaces, setRecentWorkspaces] = useState<DeviceWorkspace[]>(
    () => readWorkspaceIndex(),
  );
  const [, setRefreshKey] = useState(0);

  const activeStage =
    GUARDRAIL_STAGES.find((stage) => stage.id === activeStageId) ??
    GUARDRAIL_STAGES[2]!;

  // P11 Sample Loader: fills textarea with sample client message (cycles through fixtures cleanly)
  function handleLoadSampleMessage() {
    const fixture = fixtures[sampleIndex % fixtures.length]!;
    setProjectName(fixture.title);
    setRawText(fixture.rawText);
    setSampleIndex((idx) => (idx + 1) % fixtures.length);
    setError(null);
  }

  async function createWorkspaceFromMessage(name: string, message: string) {
    const trimmedText = message.trim();
    if (!trimmedText) {
      setError(
        'Paste a client message or click "Load a sample message" first.',
      );
      return;
    }

    if (readWorkspaceIndex().length >= MAX_WORKSPACES_PER_DEVICE) {
      setError(
        `This device already has ${MAX_WORKSPACES_PER_DEVICE} workspaces. Remove one before creating another.`,
      );
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const response = await createWorkspace({
        name: name.trim() || "Client Project Brief",
        rawText: trimmedText,
      });

      rememberWorkspace({
        id: response.workspace.id,
        name: response.workspace.name,
        editToken: response.editToken,
        clientSlug: response.clientSlug,
        lastOpened: new Date().toISOString(),
      });

      if (response.guardrailLog) {
        try {
          window.sessionStorage.setItem(
            `briefready:guardrail:${response.workspace.id}`,
            JSON.stringify(response.guardrailLog),
          );
        } catch {
          // Ignore storage quota issues.
        }
      }

      navigate(`/w/${response.workspace.id}`);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not create workspace.",
      );
    } finally {
      setCreating(false);
    }
  }

  function handleCreateWorkspace(event: FormEvent) {
    event.preventDefault();
    void createWorkspaceFromMessage(projectName, rawText);
  }

  function handleRemoveWorkspace(id: string) {
    removeWorkspaceFromIndex(id);
    setRecentWorkspaces(readWorkspaceIndex());
  }

  function enableDemoFallback() {
    setMockModeOverride(true);
    setError(null);
    setRefreshKey((k) => k + 1);
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient Background Layers */}
      <div
        aria-hidden="true"
        className="saas-grid-bg pointer-events-none fixed inset-0 z-0"
      />
      <div
        aria-hidden="true"
        className="aurora-blob -top-32 left-1/3 h-[26rem] w-[26rem] bg-emerald-500/35"
      />
      <div
        aria-hidden="true"
        className="aurora-blob top-48 right-1/4 h-80 w-80 bg-cyan-500/30"
        style={{ animationDelay: "-6s" }}
      />

      <Navbar onModeChange={() => setRefreshKey((k) => k + 1)} />

      <main className="relative z-10">
        {/* CENTERED INTRODUCTION HERO */}
        <section className="mx-auto max-w-5xl px-4 pb-12 pt-14 text-center sm:px-6 lg:pt-20">
          <div className="animate-pop-in inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold tone-emerald shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Zero-Assumption Brief Engine · Built for Freelancers</span>
          </div>

          <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] sm:text-6xl lg:text-7xl">
            <span className="word-reveal text-gradient-headline">
              From{" "}
            </span>
            <span
              className="word-reveal underline-sweep text-[var(--text-primary)]"
              style={{ animationDelay: "90ms" }}
            >
              vague chats
            </span>{" "}
            <span
              className="word-reveal text-gradient-headline"
              style={{ animationDelay: "180ms" }}
            >
              to
            </span>{" "}
            <span
              className="word-reveal text-shimmer"
              style={{ animationDelay: "270ms" }}
            >
              quote-verified briefs.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            Clients send messy WhatsApp messages like{" "}
            <em className="text-[var(--text-primary)]">
              &ldquo;build a modern site by 15 tareekh&rdquo;
            </em>
            . BriefReady separates what they actually stated (
            <strong className="tone-emerald">Confirmed</strong>) from what is
            vague (<strong className="tone-amber">Unclear</strong>) or missing (
            <strong className="tone-rose">Missing</strong>) — enforced by code so
            nothing is ever invented.
          </p>

          <div className="mt-7 flex justify-center">
            <TypewriterMorph />
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <a
              href="#workspace-launcher"
              className="btn-shimmer inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-6 py-3.5 text-sm font-bold text-slate-950 no-underline shadow-lg shadow-emerald-500/20"
            >
              <Zap className="h-4 w-4" />
              Try BriefReady Live
              <ArrowDown className="h-4 w-4" />
            </a>
            <a
              href="#guardrail"
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-3.5 text-sm font-semibold text-[var(--text-primary)] no-underline transition-all hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
            >
              <ShieldAlert className="h-4 w-4 tone-emerald" />
              Inspect Code Guardrail
            </a>
          </div>
        </section>

        {/* WORKING FEATURE DIRECTLY BELOW INTRO */}
        <section
          id="workspace-launcher"
          className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6"
        >
          <RevealBlock>
            <div className="mb-6 text-center">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider tone-emerald">
                Interactive Workspace Launcher
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                Paste a real client message & run the guardrail
              </h2>
            </div>

            <div className="grid items-start gap-8 lg:grid-cols-12">
              {/* Left: Working Paste + Sample Loader Form */}
              <form
                onSubmit={(e) => void handleCreateWorkspace(e)}
                className="border-beam glass-card space-y-4 rounded-2xl p-5 sm:p-6 shadow-xl lg:col-span-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClipboardPaste className="h-4 w-4 tone-emerald" />
                    <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                      New Workspace
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadSampleMessage}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/12 px-3 py-1 text-xs font-semibold tone-emerald transition-all hover:scale-[1.02] hover:bg-emerald-500/20"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Load a sample message
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="project-name"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Workspace / Project Name
                  </label>
                  <input
                    id="project-name"
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. Shoe Brand E-Commerce Website"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-emerald-500"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="client-raw-text"
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Client Message (English, Hinglish, or Devanagari)
                    </label>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {rawText.length} chars
                    </span>
                  </div>
                  <textarea
                    id="client-raw-text"
                    rows={5}
                    value={rawText}
                    onChange={(e) => {
                      setRawText(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Paste what the client actually sent on WhatsApp, Slack, or Email..."
                    className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-emerald-500"
                  />
                </div>

                {error ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs tone-rose">
                    <span>{error}</span>
                    <span className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={creating}
                        onClick={() =>
                          void createWorkspaceFromMessage(projectName, rawText)
                        }
                        className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/35 disabled:opacity-50"
                      >
                        Retry
                      </button>
                      {!isMockMode() ? (
                        <button
                          type="button"
                          onClick={enableDemoFallback}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                        >
                          Switch to Demo Mode
                        </button>
                      ) : null}
                    </span>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {isMockMode()
                      ? "Demo Mode active"
                      : "Wired to POST /api/workspaces"}
                  </span>
                  <button
                    type="submit"
                    disabled={creating}
                    className="btn-shimmer group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 disabled:cursor-wait disabled:opacity-70"
                  >
                    {creating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Running Quote Guardrail...
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4" />
                        Analyze & Open Workspace
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Right: Live Animated Extraction Simulator */}
              <div className="lg:col-span-5">
                <div className="animate-float-slow">
                  <HeroDemoSimulator />
                </div>
              </div>
            </div>
          </RevealBlock>
        </section>

        {/* MARQUEE: 10 STANDARD DECISIONS */}
        <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 py-3.5 overflow-hidden">
          <div className="animate-marquee gap-4">
            {[...STANDARD_DECISIONS, ...STANDARD_DECISIONS].map(
              (decision, index) => (
                <span
                  key={`${decision}-${index}`}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {decision}
                </span>
              ),
            )}
          </div>
        </section>

        {/* RECENT WORKSPACES (P10) */}
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
          <RevealBlock>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider tone-emerald">
                  Your Device Vault (P10)
                </p>
                <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                  Saved Workspaces
                </h2>
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                No login required · Private edit tokens stored locally (max 20)
              </span>
            </div>

            {recentWorkspaces.length === 0 ? (
              <div className="glass-card rounded-2xl border-dashed p-6 text-center text-sm text-[var(--text-muted)]">
                No workspaces saved on this device yet. Paste a client request
                above or click <strong>Load a sample message</strong> to create
                your first workspace.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {recentWorkspaces.map((ws) => (
                  <SpotlightCard
                    key={ws.id}
                    className="flex items-center justify-between gap-3 rounded-2xl p-4"
                  >
                    <Link
                      to={`/w/${ws.id}`}
                      className="min-w-0 flex-1 no-underline"
                    >
                      <div className="flex items-center gap-2">
                        <p className="truncate font-display text-sm font-bold text-[var(--text-primary)]">
                          {ws.name}
                        </p>
                        {ws.unavailable ? (
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tone-rose">
                            unavailable
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                        Opened {new Date(ws.lastOpened).toLocaleDateString()}
                      </p>
                    </Link>

                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/w/${ws.id}`}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold tone-emerald no-underline hover:bg-emerald-500/25"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        aria-label={`Remove ${ws.name}`}
                        onClick={() => handleRemoveWorkspace(ws.id)}
                        className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-muted)] transition-colors hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </SpotlightCard>
                ))}
              </div>
            )}
          </RevealBlock>
        </section>

        {/* EVIDENCE / WHY BRIEFREADY EXISTS */}
        <section
          id="evidence"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6"
        >
          <RevealBlock>
            <div className="mb-8 max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider tone-emerald">
                Why Vague Requests Cost Real Money
              </p>
              <h2 className="mt-1 font-display text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
                AI chatbots guess. Assumptions become unpaid scope creep.
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <SpotlightCard className="rounded-2xl p-5">
                <p className="font-display text-4xl font-extrabold tone-emerald">
                  <CountUpMetric target={47} suffix="%" />
                </p>
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  Projects missing goals
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Attributed directly to inaccurate requirements management (PMI
                  Pulse of the Profession).
                </p>
              </SpotlightCard>

              <SpotlightCard className="rounded-2xl p-5">
                <p className="font-display text-4xl font-extrabold tone-cyan">
                  <CountUpMetric target={5.1} decimals={1} suffix="%" />
                </p>
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  Budget wasted
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  $51M lost in every $1B spent when unclear scope goes
                  unquestioned (Larson / PMI).
                </p>
              </SpotlightCard>

              <SpotlightCard className="rounded-2xl p-5">
                <p className="font-display text-4xl font-extrabold tone-amber">
                  $<CountUpMetric target={5000} />
                </p>
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  Monthly unbilled scope
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  57% of agencies lose $1k–$5k/mo to scope creep; 30% lose over
                  $5,000 (Ignition 2025).
                </p>
              </SpotlightCard>

              <SpotlightCard className="rounded-2xl p-5">
                <p className="font-display text-4xl font-extrabold tone-rose">
                  <CountUpMetric target={58.7} decimals={1} suffix="%" />
                </p>
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  #1 Project challenge
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Service teams naming scope creep their most common project
                  failure point (Moovila 2025).
                </p>
              </SpotlightCard>
            </div>
          </RevealBlock>
        </section>

        {/* 3-BUCKET EXPLAINER & 8-STEP WORKFLOW */}
        <section
          id="workflow"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6"
        >
          <RevealBlock>
            <div className="mb-8">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider tone-emerald">
                Complete Product Workflow
              </p>
              <h2 className="mt-1 font-display text-3xl font-extrabold text-[var(--text-primary)]">
                Three strict buckets. Eight transparent steps.
              </h2>
            </div>

            <div className="mb-10 grid gap-4 md:grid-cols-3">
              <SpotlightCard className="rounded-2xl border-emerald-500/30 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-bold tone-emerald">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    CONFIRMED
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Exact quote required
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Stated clearly in the client&apos;s words
                </p>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  Fills the editable brief & deliverables checklist directly.
                  Example:{" "}
                  <code className="tone-emerald">
                    &ldquo;e-commerce website&rdquo;
                  </code>
                </p>
              </SpotlightCard>

              <SpotlightCard className="rounded-2xl border-amber-500/30 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold tone-amber">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    UNCLEAR
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    Exact quote required
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Mentioned, but vague or undecided
                </p>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  Renders as <strong>To be confirmed</strong> and triggers a
                  clarification question. Example:{" "}
                  <code className="tone-amber">
                    &ldquo;around 5-10 pages&rdquo;
                  </code>
                </p>
              </SpotlightCard>

              <SpotlightCard className="rounded-2xl border-rose-500/30 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-3 py-1 font-mono text-xs font-bold tone-rose">
                    <HelpCircle className="h-3.5 w-3.5" />
                    MISSING
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    No quote
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Standard decision never mentioned
                </p>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                  Renders as <strong>To be confirmed</strong> and asks the
                  client once. Example:{" "}
                  <code className="tone-rose">Payment gateway</code>
                </p>
              </SpotlightCard>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <SpotlightCard key={item.step} className="rounded-2xl p-4">
                  <span className="font-mono text-xs font-bold tone-emerald">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-1 font-display text-sm font-bold text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.detail}
                  </p>
                </SpotlightCard>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* GUARDRAIL ARCHITECTURE VISUALIZER */}
        <section
          id="guardrail"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6"
        >
          <RevealBlock>
            <div className="glass-panel rounded-3xl p-6 sm:p-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider tone-emerald">
                    Enforced in Code · Not Just Prompted
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                    The Quote Guardrail & Self-Repair Loop
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold tone-emerald">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  apps/api/src/services/extractor.ts
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-5">
                {GUARDRAIL_STAGES.map((stage) => {
                  const active = stage.id === activeStage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setActiveStageId(stage.id)}
                      className={`rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                        active
                          ? "scale-[1.02] border-emerald-500/60 bg-[var(--bg-card)] shadow-lg shadow-emerald-500/10"
                          : "border-[var(--border-subtle)] bg-[var(--bg-muted)] hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <p className="font-display text-xs font-bold text-[var(--text-primary)]">
                        {stage.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {stage.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-5 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 tone-emerald" />
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {activeStage.title} — {activeStage.subtitle}
                    </h3>
                  </div>
                  <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
                    {activeStage.description}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${activeStage.tone}`}
                >
                  {activeStage.status}
                </span>
              </div>
            </div>
          </RevealBlock>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--text-muted)] sm:px-6">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 tone-emerald" />
            <span className="font-semibold text-[var(--text-primary)]">
              BriefReady
            </span>
            <span>· From Vague to Ready</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <FileCheck2 className="h-3.5 w-3.5 tone-emerald" />
              Team Git Smashers · CodeEncoders
            </span>
            <span className="inline-flex items-center gap-1">
              <RefreshCw className="h-3.5 w-3.5 tone-cyan" />
              Gaurav Goswami & Pragya Manna
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
