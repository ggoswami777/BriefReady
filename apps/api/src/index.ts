import "dotenv/config";
import { createApp } from "./app";
import { validateRuntimeEnvironment } from "./config";

try {
  const config = validateRuntimeEnvironment();
  const app = createApp();

  app.listen(config.port, () => {
    console.log(`API listening on port ${config.port}.`);
  });
} catch (error) {
  const message =
    error instanceof Error ? error.message : "Unknown startup error.";

  console.error(`API startup validation failed: ${message}`);
  process.exitCode = 1;
}