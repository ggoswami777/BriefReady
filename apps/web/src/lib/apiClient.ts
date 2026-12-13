import {
  SAMPLE_FIXTURES,
  STANDARD_DECISIONS,
<<<<<<< HEAD
  getOpenQuestions,
=======
>>>>>>> upstream/main
  type BriefItem,
  type Bucket,
  type DecisionCategory,
  type SampleFixture,
} from "@briefready/schema";
<<<<<<< HEAD
import { formatWorkspaceExport, type ExportFormat } from "./exportBrief";
import {
  cacheClarifySnapshot,
  readClarifySnapshot,
  readWorkspaceIndex,
  removeWorkspaceFromIndex,
  renameWorkspaceInIndex,
} from "./workspaceIndex";
=======
>>>>>>> upstream/main

export type Workspace = {
  id: string;
  name: string;
  rawText: string;
  clientSlug: string;
  degradedMode: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuditEvent = {
  id: string;
  workspaceId: string;
  itemId: string | null;
  actor: "system" | "freelancer" | "client";
  action: string;
  beforeState: unknown | null;
  afterState: unknown;
  createdAt: string;
};

export type GuardrailLog = {
  attempts: number;
  quotesRejected: number;
  itemsRepaired: number;
  itemsDegraded: number;
  status: "success" | "degraded" | "failed";
};

export type WorkspaceDetails = {
  workspace: Workspace;
  items: BriefItem[];
  auditEvents: AuditEvent[];
<<<<<<< HEAD
  guardrailLog?: GuardrailLog;
  questions?: ClarifyQuestion[];
=======
>>>>>>> upstream/main
};

export type CreateWorkspaceInput = {
  name: string;
  rawText: string;
};

export type CreateWorkspaceResponse = WorkspaceDetails & {
  editToken: string;
  clientSlug: string;
  guardrailLog?: GuardrailLog;
};

export type AnalysisResponse = WorkspaceDetails & {
  guardrailLog: GuardrailLog;
};

export type UpdateWorkspaceItemInput = {
  workspaceId: string;
  itemId: string;
  editToken: string;
  bucket: Bucket;
  value: string | null;
  expectedVersion: number;
};

<<<<<<< HEAD
export type ApiHealthStatus = {
  ok: boolean;
  decisionsCount?: number;
  fixturesCount?: number;
  latencyMs?: number;
  error?: string;
};

export type ClarifyQuestion = {
  itemId: string;
  category: DecisionCategory;
  bucket: Bucket;
  quote: string | null;
  question: string;
  priority: number;
  optionGuide: string[];
};

export type ClarifySession = {
  slug: string;
  workspaceName: string;
  questions: ClarifyQuestion[];
  source: "backend" | "local_preview";
  alreadySubmittedAt?: string;
};

export type ClarifyAnswerInput = {
  itemId: string;
  value: string | null;
};

=======
>>>>>>> upstream/main
export class WorkspaceItemConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceItemConflictError";
  }
}

<<<<<<< HEAD
export class WorkspaceAuthOrMissingError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "WorkspaceAuthOrMissingError";
    this.status = status;
  }
}

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api";

const envMockMode = import.meta.env.VITE_USE_MOCK_API === "true";
const mockOverrideKey = "briefready:demo-mode";
=======
const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api";

const useMockApi = import.meta.env.VITE_USE_MOCK_API !== "false";
>>>>>>> upstream/main
const mockStorageKey = "briefready:mock-workspaces";

function createId(): string {
  return crypto.randomUUID();
}

<<<<<<< HEAD
export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

export function isMockMode(): boolean {
  if (envMockMode) {
    return true;
  }

  try {
    return window.sessionStorage.getItem(mockOverrideKey) === "true";
  } catch {
    return false;
  }
}

export function setMockModeOverride(enabled: boolean): void {
  try {
    if (enabled) {
      window.sessionStorage.setItem(mockOverrideKey, "true");
    } else {
      window.sessionStorage.removeItem(mockOverrideKey);
    }
  } catch {
    return;
  }
}

=======
>>>>>>> upstream/main
function readMockWorkspaces(): CreateWorkspaceResponse[] {
  try {
    const raw = window.sessionStorage.getItem(mockStorageKey);

    return raw ? (JSON.parse(raw) as CreateWorkspaceResponse[]) : [];
  } catch {
    return [];
  }
}

function writeMockWorkspaces(workspaces: CreateWorkspaceResponse[]): void {
  try {
    window.sessionStorage.setItem(mockStorageKey, JSON.stringify(workspaces));
  } catch {
    return;
  }
}

function createMissingItem(category: DecisionCategory): BriefItem {
  return {
    id: createId(),
    category,
    label: category,
    bucket: "missing",
    value: null,
    quote: null,
    quoteStart: null,
    quoteEnd: null,
    provenance: "source_text",
    degraded: false,
    version: 1,
  };
}

function createItem(
  rawText: string,
  category: DecisionCategory,
  bucket: BriefItem["bucket"],
  value: string | null,
  quote: string | null,
): BriefItem {
  const quoteStart = quote ? rawText.indexOf(quote) : -1;

  return {
    ...createMissingItem(category),
    bucket,
    value,
    quote,
    quoteStart: quoteStart >= 0 ? quoteStart : null,
    quoteEnd: quoteStart >= 0 && quote ? quoteStart + quote.length : null,
  };
}

<<<<<<< HEAD
function findPatternQuote(rawText: string, pattern: RegExp): string | null {
  return rawText.match(pattern)?.[0] ?? null;
}

=======
>>>>>>> upstream/main
function createMockItems(rawText: string): BriefItem[] {
  const byCategory = new Map<DecisionCategory, BriefItem>();

  const register = (
    category: DecisionCategory,
    bucket: BriefItem["bucket"],
    value: string | null,
    quote: string | null,
  ) => {
    byCategory.set(category, createItem(rawText, category, bucket, value, quote));
  };

<<<<<<< HEAD
  const ecomQuote = findPatternQuote(rawText, /\be-?commerce website\b/i);
  const marketingQuote = findPatternQuote(
    rawText,
    /\bmarketing site and a clean web dashboard\b/i,
  );
  if (ecomQuote) {
    register("Project type and goal", "confirmed", "E-commerce website", ecomQuote);
  } else if (marketingQuote) {
    register(
      "Project type and goal",
      "confirmed",
      "Marketing site and web dashboard",
      marketingQuote,
    );
  }

  const pageRangeQuote = findPatternQuote(
    rawText,
    /\baround\s+\d+\s*-\s*\d+\s+pages?\b/i,
  );
  if (pageRangeQuote) {
    register("Deliverables and page count", "unclear", null, pageRangeQuote);
  }

  const shoeFeaturesQuote = findPatternQuote(
    rawText,
    /\bbrowse shoes,\s*view sizes,\s*add to cart,\s*and checkout\b/i,
  );
  const saasFeaturesQuote = findPatternQuote(
    rawText,
    /\bpricing page,\s*user login,\s*and role permissions\b/i,
  );
  if (shoeFeaturesQuote) {
=======
  if (rawText.includes("e-commerce website")) {
    register(
      "Project type and goal",
      "confirmed",
      "E-commerce website",
      "e-commerce website",
    );
  }

  if (rawText.includes("around 5-10 pages")) {
    register(
      "Deliverables and page count",
      "unclear",
      null,
      "around 5-10 pages",
    );
  }

  if (rawText.includes("browse shoes, view sizes, add to cart, and checkout")) {
>>>>>>> upstream/main
    register(
      "Key features",
      "confirmed",
      "Browse shoes, view sizes, add to cart, and checkout",
<<<<<<< HEAD
      shoeFeaturesQuote,
    );
  } else if (saasFeaturesQuote) {
    register(
      "Key features",
      "confirmed",
      "Pricing page, user login, and role permissions",
      saasFeaturesQuote,
    );
  }

  const assetQuote = findPatternQuote(
    rawText,
    /\bnot sure yet who will provide the product photos and descriptions\b/i,
  );
  if (assetQuote) {
    register("Content and assets ownership", "unclear", null, assetQuote);
  }

  const tareekhQuote = findPatternQuote(rawText, /\bby the\s+\d+\s+tareekh\b/i);
  const nextMonthQuote = findPatternQuote(rawText, /\bby next month\b/i);
  const quicklyQuote = findPatternQuote(rawText, /\bquickly\b/i);
  if (tareekhQuote) {
    register("Timeline", "unclear", null, tareekhQuote);
  } else if (nextMonthQuote) {
    register("Timeline", "unclear", null, nextMonthQuote);
  } else if (quicklyQuote) {
    register("Timeline", "unclear", null, quicklyQuote);
  }

  const budgetQuote = findPatternQuote(rawText, /\bbudget is not decided\b/i);
  if (budgetQuote) {
    register("Budget", "unclear", null, budgetQuote);
  }

  const modernQuote = findPatternQuote(rawText, /\bmodern\b/i);
  const cleanQuote = findPatternQuote(rawText, /\bclean and fast\b/i);
  if (modernQuote) {
    register("Look and feel", "unclear", null, modernQuote);
  } else if (cleanQuote) {
    register("Look and feel", "unclear", null, cleanQuote);
  }

  const hostingQuote = findPatternQuote(
    rawText,
    /\bfigure out the domain and hosting\b/i,
  );
  if (hostingQuote) {
    register("Domain, hosting and tech", "unclear", null, hostingQuote);
=======
      "browse shoes, view sizes, add to cart, and checkout",
    );
  }

  if (rawText.includes("not sure yet who will provide")) {
    register(
      "Content and assets ownership",
      "unclear",
      null,
      "not sure yet who will provide the product photos and descriptions",
    );
  }

  if (rawText.includes("by the 15 tareekh")) {
    register("Timeline", "unclear", null, "by the 15 tareekh");
  }

  if (rawText.includes("Budget is not decided")) {
    register("Budget", "unclear", null, "Budget is not decided");
  }

  if (rawText.includes("modern")) {
    register("Look and feel", "unclear", null, "modern");
  }

  if (rawText.includes("figure out the domain and hosting")) {
    register(
      "Domain, hosting and tech",
      "unclear",
      null,
      "figure out the domain and hosting",
    );
>>>>>>> upstream/main
  }

  return STANDARD_DECISIONS.map(
    (category) => byCategory.get(category) ?? createMissingItem(category),
  );
}

function createMockWorkspace(
  input: CreateWorkspaceInput,
): CreateWorkspaceResponse {
  const now = new Date().toISOString();
  const workspaceId = createId();
  const editToken = `mock-${createId()}`;
  const clientSlug = `mock-${createId()}`;
<<<<<<< HEAD
  const items = createMockItems(input.rawText);
=======
>>>>>>> upstream/main

  const response: CreateWorkspaceResponse = {
    workspace: {
      id: workspaceId,
      name: input.name.trim() || "Untitled workspace",
      rawText: input.rawText,
      clientSlug,
      degradedMode: false,
      createdAt: now,
      updatedAt: now,
    },
<<<<<<< HEAD
    items,
    auditEvents: [
      {
        id: createId(),
        workspaceId,
        itemId: null,
        actor: "system",
        action: "workspace_created",
        beforeState: null,
        afterState: { itemCount: items.length, mode: "demo" },
        createdAt: now,
      },
    ],
    editToken,
    clientSlug,
    guardrailLog: {
      attempts: 1,
      quotesRejected: 0,
      itemsRepaired: 0,
      itemsDegraded: 0,
      status: "success",
    },
  };

  writeMockWorkspaces([response, ...readMockWorkspaces()]);
  cacheClarifySnapshot({
    slug: clientSlug,
    workspaceName: response.workspace.name,
    items: response.items,
    updatedAt: now,
  });

=======
    items: [],
    auditEvents: [],
    editToken,
    clientSlug,
  };

  writeMockWorkspaces([response, ...readMockWorkspaces()]);
>>>>>>> upstream/main
  return response;
}

async function parseError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();

    if (
      body &&
      typeof body === "object" &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      return body.error;
    }
  } catch {
    return `Request failed with status ${response.status}.`;
  }

  return `Request failed with status ${response.status}.`;
}

<<<<<<< HEAD
export function getSampleFixtures(): SampleFixture[] {
  return SAMPLE_FIXTURES;
}

export async function checkApiHealth(): Promise<ApiHealthStatus> {
  const startedAt = performance.now();

  try {
    const response = await fetch(`${apiBaseUrl}/health`, {
      signal: AbortSignal.timeout(3500),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Health endpoint returned ${response.status}`,
      };
    }

    const data = (await response.json()) as {
      ok: boolean;
      decisionsCount?: number;
      fixturesCount?: number;
    };

    return {
      ok: Boolean(data.ok),
      decisionsCount: data.decisionsCount,
      fixturesCount: data.fixturesCount,
      latencyMs: Math.round(performance.now() - startedAt),
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not reach backend server.",
    };
  }
=======
export function isMockMode(): boolean {
  return useMockApi;
}

export function getSampleFixtures(): SampleFixture[] {
  return SAMPLE_FIXTURES;
>>>>>>> upstream/main
}

export async function createWorkspace(
  input: CreateWorkspaceInput,
): Promise<CreateWorkspaceResponse> {
<<<<<<< HEAD
  if (isMockMode()) {
=======
  if (useMockApi) {
>>>>>>> upstream/main
    return createMockWorkspace(input);
  }

  const response = await fetch(`${apiBaseUrl}/workspaces`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

<<<<<<< HEAD
  const created = (await response.json()) as CreateWorkspaceResponse;

  cacheClarifySnapshot({
    slug: created.clientSlug || created.workspace.clientSlug,
    workspaceName: created.workspace.name,
    items: created.items,
    updatedAt: created.workspace.updatedAt,
  });

  return created;
=======
  return (await response.json()) as CreateWorkspaceResponse;
>>>>>>> upstream/main
}

export async function getWorkspace(
  workspaceId: string,
  editToken: string,
): Promise<WorkspaceDetails> {
<<<<<<< HEAD
  if (isMockMode()) {
=======
  if (useMockApi) {
>>>>>>> upstream/main
    const workspace = readMockWorkspaces().find(
      (item) =>
        item.workspace.id === workspaceId && item.editToken === editToken,
    );

    if (!workspace) {
<<<<<<< HEAD
      throw new WorkspaceAuthOrMissingError(
        404,
        "Demo workspace is unavailable in this browser session.",
      );
    }

    const localEntry = readWorkspaceIndex().find((w) => w.id === workspaceId);
    if (localEntry && localEntry.name !== workspace.workspace.name) {
      workspace.workspace.name = localEntry.name;
=======
      throw new Error("Mock workspace is unavailable in this browser session.");
>>>>>>> upstream/main
    }

    return workspace;
  }

  const response = await fetch(`${apiBaseUrl}/workspaces/${workspaceId}`, {
    headers: { "x-edit-token": editToken },
  });

<<<<<<< HEAD
  if (response.status === 401 || response.status === 404) {
    throw new WorkspaceAuthOrMissingError(
      response.status,
      await parseError(response),
    );
  }

=======
>>>>>>> upstream/main
  if (!response.ok) {
    throw new Error(await parseError(response));
  }

<<<<<<< HEAD
  const loaded = (await response.json()) as WorkspaceDetails;

  cacheClarifySnapshot({
    slug: loaded.workspace.clientSlug,
    workspaceName: loaded.workspace.name,
    items: loaded.items,
    updatedAt: loaded.workspace.updatedAt,
  });

  return loaded;
}

export async function renameWorkspace(
  workspaceId: string,
  editToken: string,
  name: string,
): Promise<{ name: string; syncedToServer: boolean }> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Workspace name cannot be empty.");
  }

  if (isMockMode()) {
    const workspaces = readMockWorkspaces();
    const updated = workspaces.map((w) =>
      w.workspace.id === workspaceId
        ? {
            ...w,
            workspace: {
              ...w.workspace,
              name: trimmed,
              updatedAt: new Date().toISOString(),
            },
          }
        : w,
    );
    writeMockWorkspaces(updated);
    renameWorkspaceInIndex(workspaceId, trimmed);
    return { name: trimmed, syncedToServer: false };
  }

  try {
    const response = await fetch(`${apiBaseUrl}/workspaces/${workspaceId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-edit-token": editToken,
      },
      body: JSON.stringify({ name: trimmed }),
    });

    if (response.ok) {
      renameWorkspaceInIndex(workspaceId, trimmed);
      return { name: trimmed, syncedToServer: true };
    }

    throw new Error(await parseError(response));
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not reach the server to rename this workspace.");
    }
    throw error;
  }
}

export async function deleteWorkspace(
  workspaceId: string,
  editToken: string,
): Promise<{ deletedFromServer: boolean }> {
  if (isMockMode()) {
    writeMockWorkspaces(
      readMockWorkspaces().filter((w) => w.workspace.id !== workspaceId),
    );
    removeWorkspaceFromIndex(workspaceId);
    return { deletedFromServer: false };
  }

  try {
    const response = await fetch(`${apiBaseUrl}/workspaces/${workspaceId}`, {
      method: "DELETE",
      headers: { "x-edit-token": editToken },
    });

    if (response.status === 204 || response.ok) {
      removeWorkspaceFromIndex(workspaceId);
      return { deletedFromServer: true };
    }

    throw new Error(await parseError(response));
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not reach the server to delete this workspace.");
    }
    throw error;
  }
=======
  return (await response.json()) as WorkspaceDetails;
>>>>>>> upstream/main
}

export async function runWorkspaceAnalysis(
  workspaceId: string,
  editToken: string,
): Promise<AnalysisResponse> {
<<<<<<< HEAD
  if (isMockMode()) {
=======
  if (useMockApi) {
>>>>>>> upstream/main
    const workspaces = readMockWorkspaces();
    const index = workspaces.findIndex(
      (item) =>
        item.workspace.id === workspaceId && item.editToken === editToken,
    );

    if (index === -1) {
<<<<<<< HEAD
      throw new Error("Demo workspace is unavailable in this browser session.");
=======
      throw new Error("Mock workspace is unavailable in this browser session.");
>>>>>>> upstream/main
    }

    const existing = workspaces[index]!;
    const now = new Date().toISOString();

    const guardrailLog: GuardrailLog = {
      attempts: 1,
      quotesRejected: 0,
      itemsRepaired: 0,
      itemsDegraded: 0,
      status: "success",
    };

<<<<<<< HEAD
    const items = createMockItems(existing.workspace.rawText);

=======
>>>>>>> upstream/main
    const updated: CreateWorkspaceResponse = {
      ...existing,
      workspace: {
        ...existing.workspace,
        degradedMode: false,
        updatedAt: now,
      },
<<<<<<< HEAD
      items,
=======
      items: createMockItems(existing.workspace.rawText),
>>>>>>> upstream/main
      auditEvents: [
        {
          id: createId(),
          workspaceId,
          itemId: null,
          actor: "system",
          action: "workspace_reanalyzed",
          beforeState: null,
<<<<<<< HEAD
          afterState: { mode: "demo", itemCount: items.length },
=======
          afterState: { mode: "mock" },
>>>>>>> upstream/main
          createdAt: now,
        },
        ...existing.auditEvents,
      ],
      guardrailLog,
    };

    workspaces[index] = updated;
    writeMockWorkspaces(workspaces);

<<<<<<< HEAD
    cacheClarifySnapshot({
      slug: updated.workspace.clientSlug,
      workspaceName: updated.workspace.name,
      items: updated.items,
      updatedAt: now,
    });

=======
>>>>>>> upstream/main
    return {
      workspace: updated.workspace,
      items: updated.items,
      auditEvents: updated.auditEvents,
      guardrailLog,
    };
  }

  const response = await fetch(
    `${apiBaseUrl}/workspaces/${workspaceId}/analyze`,
    {
      method: "POST",
      headers: { "x-edit-token": editToken },
    },
  );

  if (!response.ok) {
<<<<<<< HEAD
    if (response.status === 401 || response.status === 404) {
      throw new WorkspaceAuthOrMissingError(
        response.status,
        await parseError(response),
      );
    }
    throw new Error(await parseError(response));
  }

  const analyzed = (await response.json()) as AnalysisResponse;

  cacheClarifySnapshot({
    slug: analyzed.workspace.clientSlug,
    workspaceName: analyzed.workspace.name,
    items: analyzed.items,
    updatedAt: analyzed.workspace.updatedAt,
  });

  return analyzed;
=======
    throw new Error(await parseError(response));
  }

  return (await response.json()) as AnalysisResponse;
>>>>>>> upstream/main
}

export async function updateWorkspaceItem(
  input: UpdateWorkspaceItemInput,
): Promise<BriefItem> {
<<<<<<< HEAD
  if (isMockMode()) {
=======
  if (useMockApi) {
>>>>>>> upstream/main
    const workspaces = readMockWorkspaces();
    const workspaceIndex = workspaces.findIndex(
      (entry) =>
        entry.workspace.id === input.workspaceId &&
        entry.editToken === input.editToken,
    );

    if (workspaceIndex === -1) {
<<<<<<< HEAD
      throw new Error("Demo workspace is unavailable in this browser session.");
=======
      throw new Error("Mock workspace is unavailable in this browser session.");
>>>>>>> upstream/main
    }

    const workspace = workspaces[workspaceIndex]!;
    const itemIndex = workspace.items.findIndex(
      (item) => item.id === input.itemId,
    );

    if (itemIndex === -1) {
      throw new Error("Workspace item not found.");
    }

    const currentItem = workspace.items[itemIndex]!;

    if (currentItem.version !== input.expectedVersion) {
      throw new WorkspaceItemConflictError(
        "This item was changed by someone else. Reload and try again.",
      );
    }

    const normalizedValue =
<<<<<<< HEAD
      input.bucket === "confirmed" ? (input.value?.trim() ?? "") : null;
=======
      input.bucket === "confirmed" ? input.value?.trim() ?? "" : null;
>>>>>>> upstream/main

    if (input.bucket === "confirmed" && !normalizedValue) {
      throw new Error("Confirmed items require a non-empty value.");
    }

    const updatedItem: BriefItem = {
      ...currentItem,
      bucket: input.bucket,
      value: normalizedValue,
      quote: null,
      quoteStart: null,
      quoteEnd: null,
      provenance: "freelancer",
      degraded: false,
      version: currentItem.version + 1,
    };

<<<<<<< HEAD
    const now = new Date().toISOString();
    const updatedItems = workspace.items.map((item) =>
      item.id === input.itemId ? updatedItem : item,
    );

=======
>>>>>>> upstream/main
    const updatedWorkspaces = [...workspaces];
    updatedWorkspaces[workspaceIndex] = {
      ...workspace,
      workspace: {
        ...workspace.workspace,
<<<<<<< HEAD
        updatedAt: now,
      },
      items: updatedItems,
      auditEvents: [
        {
          id: createId(),
          workspaceId: workspace.workspace.id,
          itemId: updatedItem.id,
          actor: "freelancer",
          action: "item_updated",
          beforeState: currentItem,
          afterState: updatedItem,
          createdAt: now,
        },
        ...workspace.auditEvents,
      ],
    };

    writeMockWorkspaces(updatedWorkspaces);
    cacheClarifySnapshot({
      slug: workspace.workspace.clientSlug,
      workspaceName: workspace.workspace.name,
      items: updatedItems,
      updatedAt: now,
    });
=======
        updatedAt: new Date().toISOString(),
      },
      items: workspace.items.map((item) =>
        item.id === input.itemId ? updatedItem : item,
      ),
    };

    writeMockWorkspaces(updatedWorkspaces);
>>>>>>> upstream/main

    return updatedItem;
  }

  const response = await fetch(
    `${apiBaseUrl}/workspaces/${input.workspaceId}/items/${input.itemId}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-edit-token": input.editToken,
      },
      body: JSON.stringify({
        bucket: input.bucket,
        value: input.value,
        expectedVersion: input.expectedVersion,
      }),
    },
  );

  if (response.status === 409) {
    throw new WorkspaceItemConflictError(await parseError(response));
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const body = (await response.json()) as { item: BriefItem };

  return body.item;
<<<<<<< HEAD
}

export async function fetchWorkspaceExport(
  workspaceId: string,
  editToken: string,
  format: ExportFormat,
  fallback: { workspaceName: string; items: BriefItem[]; clientSlug: string },
): Promise<{ content: string; source: "backend" | "client" }> {
  const clarifyUrl = `${window.location.origin}/clarify/${fallback.clientSlug}`;

  if (!isMockMode()) {
    const response = await fetch(
      `${apiBaseUrl}/workspaces/${workspaceId}/export?format=${format}`,
      { headers: { "x-edit-token": editToken } },
    );

    if (!response.ok) {
      throw new Error(await parseError(response));
    }

    return { content: await response.text(), source: "backend" };
  }

  return {
    content: formatWorkspaceExport(
      fallback.workspaceName,
      fallback.items,
      format,
      clarifyUrl,
    ),
    source: "client",
  };
}

export function buildClarifyQuestions(items: BriefItem[]): ClarifyQuestion[] {
  return getOpenQuestions(items);
}

export async function getClarifySession(slug: string): Promise<ClarifySession> {
  if (!isMockMode()) {
    const response = await fetch(`${apiBaseUrl}/clarify/${slug}`);
    if (!response.ok) {
      throw new Error(await parseError(response));
    }
    const data = (await response.json()) as {
      workspaceName?: string;
      questions: ClarifyQuestion[];
    };

    return {
      slug,
      workspaceName: data.workspaceName ?? "Project Clarification",
      questions: data.questions,
      source: "backend",
    };
  }

  const cached = readClarifySnapshot(slug);

  if (cached) {
    return {
      slug,
      workspaceName: cached.workspaceName,
      questions: buildClarifyQuestions(cached.items),
      source: "local_preview",
      alreadySubmittedAt: cached.submittedAt,
    };
  }

  throw new Error(
    "This clarification link could not be loaded. Make sure the workspace was opened in this browser or that the backend /api/clarify/:slug route is active.",
  );
}

export async function submitClarifyAnswers(
  slug: string,
  answers: ClarifyAnswerInput[],
): Promise<{ source: "backend" | "local_preview"; items?: BriefItem[] }> {
  if (!isMockMode()) {
    const response = await fetch(`${apiBaseUrl}/clarify/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    });

    if (!response.ok) {
      throw new Error(await parseError(response));
    }
    return { source: "backend" };
  }

  const cached = readClarifySnapshot(slug);

  if (!cached) {
    throw new Error("Clarification session not found.");
  }

  const now = new Date().toISOString();
  const answerMap = new Map(
    answers.map((a) => [a.itemId, a.value?.trim() ?? ""]),
  );

  const updatedItems: BriefItem[] = cached.items.map((item) => {
    const answer = answerMap.get(item.id);
    if (!answer) {
      return item;
    }

    return {
      ...item,
      bucket: "confirmed",
      value: answer,
      provenance: "client_form",
      degraded: false,
      version: item.version + 1,
    };
  });

  cacheClarifySnapshot({
    ...cached,
    items: updatedItems,
    updatedAt: now,
    submittedAt: now,
  });

  return { source: "local_preview", items: updatedItems };
}
=======
}
>>>>>>> upstream/main
