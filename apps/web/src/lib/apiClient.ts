import {
  SAMPLE_FIXTURES,
  STANDARD_DECISIONS,
  type BriefItem,
  type Bucket,
  type DecisionCategory,
  type SampleFixture,
} from "@briefready/schema";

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

export class WorkspaceItemConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceItemConflictError";
  }
}

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000/api";

const useMockApi = import.meta.env.VITE_USE_MOCK_API !== "false";
const mockStorageKey = "briefready:mock-workspaces";

function createId(): string {
  return crypto.randomUUID();
}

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
    register(
      "Key features",
      "confirmed",
      "Browse shoes, view sizes, add to cart, and checkout",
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
    items: [],
    auditEvents: [],
    editToken,
    clientSlug,
  };

  writeMockWorkspaces([response, ...readMockWorkspaces()]);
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

export function isMockMode(): boolean {
  return useMockApi;
}

export function getSampleFixtures(): SampleFixture[] {
  return SAMPLE_FIXTURES;
}

export async function createWorkspace(
  input: CreateWorkspaceInput,
): Promise<CreateWorkspaceResponse> {
  if (useMockApi) {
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

  return (await response.json()) as CreateWorkspaceResponse;
}

export async function getWorkspace(
  workspaceId: string,
  editToken: string,
): Promise<WorkspaceDetails> {
  if (useMockApi) {
    const workspace = readMockWorkspaces().find(
      (item) =>
        item.workspace.id === workspaceId && item.editToken === editToken,
    );

    if (!workspace) {
      throw new Error("Mock workspace is unavailable in this browser session.");
    }

    return workspace;
  }

  const response = await fetch(`${apiBaseUrl}/workspaces/${workspaceId}`, {
    headers: { "x-edit-token": editToken },
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as WorkspaceDetails;
}

export async function runWorkspaceAnalysis(
  workspaceId: string,
  editToken: string,
): Promise<AnalysisResponse> {
  if (useMockApi) {
    const workspaces = readMockWorkspaces();
    const index = workspaces.findIndex(
      (item) =>
        item.workspace.id === workspaceId && item.editToken === editToken,
    );

    if (index === -1) {
      throw new Error("Mock workspace is unavailable in this browser session.");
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

    const updated: CreateWorkspaceResponse = {
      ...existing,
      workspace: {
        ...existing.workspace,
        degradedMode: false,
        updatedAt: now,
      },
      items: createMockItems(existing.workspace.rawText),
      auditEvents: [
        {
          id: createId(),
          workspaceId,
          itemId: null,
          actor: "system",
          action: "workspace_reanalyzed",
          beforeState: null,
          afterState: { mode: "mock" },
          createdAt: now,
        },
        ...existing.auditEvents,
      ],
      guardrailLog,
    };

    workspaces[index] = updated;
    writeMockWorkspaces(workspaces);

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
    throw new Error(await parseError(response));
  }

  return (await response.json()) as AnalysisResponse;
}

export async function updateWorkspaceItem(
  input: UpdateWorkspaceItemInput,
): Promise<BriefItem> {
  if (useMockApi) {
    const workspaces = readMockWorkspaces();
    const workspaceIndex = workspaces.findIndex(
      (entry) =>
        entry.workspace.id === input.workspaceId &&
        entry.editToken === input.editToken,
    );

    if (workspaceIndex === -1) {
      throw new Error("Mock workspace is unavailable in this browser session.");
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
      input.bucket === "confirmed" ? input.value?.trim() ?? "" : null;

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

    const updatedWorkspaces = [...workspaces];
    updatedWorkspaces[workspaceIndex] = {
      ...workspace,
      workspace: {
        ...workspace.workspace,
        updatedAt: new Date().toISOString(),
      },
      items: workspace.items.map((item) =>
        item.id === input.itemId ? updatedItem : item,
      ),
    };

    writeMockWorkspaces(updatedWorkspaces);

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
}