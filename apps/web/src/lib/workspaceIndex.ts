export type DeviceWorkspace = {
  id: string;
  name: string;
  editToken: string;
  clientSlug?: string;
  lastOpened: string;
};

const STORAGE_KEY = "briefready:workspaces";
const MAX_WORKSPACES = 20;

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


export function saveWorkspaceIndex(workspaces: DeviceWorkspace[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(workspaces.slice(0, MAX_WORKSPACES)),
    );
  } catch {
    return;
  }
}


export function rememberWorkspace(workspace: DeviceWorkspace): void {
  const existing = readWorkspaceIndex().filter(
    (item) => item.id !== workspace.id,
  );

  saveWorkspaceIndex([
    {
      ...workspace,
      lastOpened: new Date().toISOString(),
    },
    ...existing,
  ]);
}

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
