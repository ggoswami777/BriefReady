import {
  SAMPLE_FIXTURES,
  type BriefItem,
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
  guardrailLog?: {
    attempts: number;
    quotesRejected: number;
    itemsRepaired: number;
    itemsDegraded: number;
    status: "success" | "degraded" | "failed";
  };
};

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

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) ? (parsed as CreateWorkspaceResponse[]) : [];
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
    auditEvents: [
      {
        id: createId(),
        workspaceId,
        itemId: null,
        actor: "system",
        action: "workspace_created",
        beforeState: null,
        afterState: {
          mode: "mock",
        },
        createdAt: now,
      },
    ],
    editToken,
    clientSlug,
  };

  writeMockWorkspaces([response, ...readMockWorkspaces()]);

  return response;
}

async function parseError(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();

    if (
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
    ) {
      return data.error;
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
    headers: {
      "Content-Type": "application/json",
    },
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
    const mockWorkspace = readMockWorkspaces().find(
      (item) => item.workspace.id === workspaceId,
    );

    if (!mockWorkspace || mockWorkspace.editToken !== editToken) {
      throw new Error("Mock workspace is unavailable in this browser session.");
    }

    return {
      workspace: mockWorkspace.workspace,
      items: mockWorkspace.items,
      auditEvents: mockWorkspace.auditEvents,
    };
  }

  const response = await fetch(`${apiBaseUrl}/workspaces/${workspaceId}`, {
    headers: {
      "x-edit-token": editToken,
    },
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as WorkspaceDetails;
}