<<<<<<< HEAD
import type { BriefItem } from "@briefready/schema";

=======
>>>>>>> upstream/main
export type DeviceWorkspace = {
  id: string;
  name: string;
  editToken: string;
  clientSlug?: string;
  lastOpened: string;
<<<<<<< HEAD
  unavailable?: boolean;
};

export type CachedClarifySnapshot = {
  slug: string;
  workspaceName: string;
  items: BriefItem[];
  updatedAt: string;
  submittedAt?: string;
};

const STORAGE_KEY = "briefready:workspaces";
const CLARIFY_CACHE_KEY = "briefready:clarify-snapshots";
export const MAX_WORKSPACES_PER_DEVICE = 20;
=======
};

const STORAGE_KEY = "briefready:workspaces";
const MAX_WORKSPACES = 20;
>>>>>>> upstream/main

function isDeviceWorkspace(value: unknown): value is DeviceWorkspace {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.editToken === "string" &&
    typeof candidate.lastOpened === "string" &&
    (candidate.clientSlug === undefined ||
<<<<<<< HEAD
      typeof candidate.clientSlug === "string") &&
    (candidate.unavailable === undefined ||
      typeof candidate.unavailable === "boolean")
  );
}

export function readWorkspaceIndex(): DeviceWorkspace[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isDeviceWorkspace);
  } catch {
    return [];
  }
}

=======
      typeof candidate.clientSlug === "string")
  );
}


export function readWorkspaceIndex():DeviceWorkspace[]{
    try {
        const raw=window.localStorage.getItem(STORAGE_KEY);

        if(!raw){
            return [];
        }

        const parsed:unknown=JSON.parse(raw);

        if(!Array.isArray(parsed)){
            return [];
        }

        return parsed.filter(isDeviceWorkspace);
    } catch (error) {
        return [];
    }
}


>>>>>>> upstream/main
export function saveWorkspaceIndex(workspaces: DeviceWorkspace[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
<<<<<<< HEAD
      JSON.stringify(workspaces.slice(0, MAX_WORKSPACES_PER_DEVICE)),
=======
      JSON.stringify(workspaces.slice(0, MAX_WORKSPACES)),
>>>>>>> upstream/main
    );
  } catch {
    return;
  }
}

<<<<<<< HEAD
=======

>>>>>>> upstream/main
export function rememberWorkspace(workspace: DeviceWorkspace): void {
  const existing = readWorkspaceIndex().filter(
    (item) => item.id !== workspace.id,
  );

  saveWorkspaceIndex([
    {
      ...workspace,
<<<<<<< HEAD
      unavailable: false,
=======
>>>>>>> upstream/main
      lastOpened: new Date().toISOString(),
    },
    ...existing,
  ]);
}

<<<<<<< HEAD
export function renameWorkspaceInIndex(
  workspaceId: string,
  name: string,
): void {
  const next = readWorkspaceIndex().map((workspace) =>
    workspace.id === workspaceId
      ? { ...workspace, name, lastOpened: new Date().toISOString() }
      : workspace,
  );
  saveWorkspaceIndex(next);
}

export function markWorkspaceUnavailable(workspaceId: string): void {
  const next = readWorkspaceIndex().map((workspace) =>
    workspace.id === workspaceId
      ? { ...workspace, unavailable: true }
      : workspace,
  );
  saveWorkspaceIndex(next);
}

=======
>>>>>>> upstream/main
export function removeWorkspaceFromIndex(workspaceId: string): void {
  saveWorkspaceIndex(
    readWorkspaceIndex().filter((workspace) => workspace.id !== workspaceId),
  );
}

export function getWorkspaceToken(workspaceId: string): string | null {
  const hash = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : "";

  const tokenFromHash = new URLSearchParams(hash).get("t");

  if (tokenFromHash) {
    return tokenFromHash;
  }

  return (
    readWorkspaceIndex().find((workspace) => workspace.id === workspaceId)
      ?.editToken ?? null
  );
}
<<<<<<< HEAD

export function hasTokenInUrlHash(): boolean {
  const hash = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : "";
  return Boolean(new URLSearchParams(hash).get("t"));
}

export function cacheClarifySnapshot(snapshot: CachedClarifySnapshot): void {
  try {
    const raw = window.localStorage.getItem(CLARIFY_CACHE_KEY);
    const existing = raw
      ? (JSON.parse(raw) as Record<string, CachedClarifySnapshot>)
      : {};
    existing[snapshot.slug] = snapshot;
    window.localStorage.setItem(CLARIFY_CACHE_KEY, JSON.stringify(existing));
  } catch {
    return;
  }
}

export function readClarifySnapshot(
  slug: string,
): CachedClarifySnapshot | null {
  try {
    const raw = window.localStorage.getItem(CLARIFY_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Record<string, CachedClarifySnapshot>;
    return parsed[slug] ?? null;
  } catch {
    return null;
  }
}
=======
>>>>>>> upstream/main
