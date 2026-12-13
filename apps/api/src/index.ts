import "dotenv/config";

import { createApp } from "./app";
import { validateRuntimeEnvironment } from "./config";
import { deleteExpiredWorkspaces } from "./db/workspaceRepo";

async function runRetentionCleanup(): Promise<void> {
  try {
    const deletedCount = await deleteExpiredWorkspaces();
    if (deletedCount > 0) {
      console.info(
        `Removed ${deletedCount} workspace(s) past 30-day retention.`,
      );
    }
  } catch (error) {
    console.error("Workspace retention cleanup failed.", error);
  }
}

try {
  const config = validateRuntimeEnvironment();
  const app = createApp();

  void runRetentionCleanup();
  const retentionTimer = setInterval(
    () => void runRetentionCleanup(),
    24 * 60 * 60 * 1000,
  );
  retentionTimer.unref();

  app.listen(config.port, () => {
    console.log(`API listening on port ${config.port}.`);
  });
} catch (error) {
  const message =
    error instanceof Error ? error.message : "Unknown startup error.";

  console.error(`API startup validation failed: ${message}`);
  process.exitCode = 1;
}
