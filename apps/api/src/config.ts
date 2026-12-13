const DEFAULT_PORT = 4000;
const DEFAULT_LLM_TIMEOUT_MS = 12_000;
const MIN_LLM_TIMEOUT_MS = 1_000;
const MAX_LLM_TIMEOUT_MS = 60_000;
const LOCAL_WEB_ORIGIN = "http://localhost:5173";

export type RuntimeConfig = {
  port: number;
  databaseUrl: string | null;
  llmApiKey: string | null;
  llmTimeoutMs: number;
  allowedOrigins: string[];
  isProduction: boolean;
};

function readTrimmedEnvironmentValue(name: string): string | null {
  const value = process.env[name]?.trim();

  return value ? value : null;
}

function parsePositiveInteger(
  value: string | null,
  fallback: number,
  name: string,
): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}

function parseAllowedOrigins(
  rawOrigins: string | null,
  isProduction: boolean,
): string[] {
  const origins = (rawOrigins ?? LOCAL_WEB_ORIGIN)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (isProduction && !rawOrigins) {
    throw new Error(
      "ALLOWED_ORIGIN is required when NODE_ENV is production.",
    );
  }

  if (origins.length === 0) {
    throw new Error("ALLOWED_ORIGIN must contain at least one origin.");
  }

  for (const origin of origins) {
    let parsed: URL;

    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`ALLOWED_ORIGIN contains an invalid URL: ${origin}`);
    }

    if (
      parsed.protocol !== "http:" &&
      parsed.protocol !== "https:"
    ) {
      throw new Error(
        `ALLOWED_ORIGIN must use http or https: ${origin}`,
      );
    }
  }

  return origins;
}

export function getRuntimeConfig(): RuntimeConfig {
  const isProduction = process.env.NODE_ENV === "production";
  const databaseUrl =
    isProduction || process.env.NODE_ENV !== "test"
      ? readTrimmedEnvironmentValue("DATABASE_URL")
      : readTrimmedEnvironmentValue("DATABASE_URL_TEST") ??
        readTrimmedEnvironmentValue("DATABASE_URL");

  const llmApiKey =
    readTrimmedEnvironmentValue("GROQ_API_KEY") ??
    readTrimmedEnvironmentValue("LLM_API_KEY");

  const llmTimeoutMs = parsePositiveInteger(
    readTrimmedEnvironmentValue("LLM_TIMEOUT_MS"),
    DEFAULT_LLM_TIMEOUT_MS,
    "LLM_TIMEOUT_MS",
  );

  if (
    llmTimeoutMs < MIN_LLM_TIMEOUT_MS ||
    llmTimeoutMs > MAX_LLM_TIMEOUT_MS
  ) {
    throw new Error(
      `LLM_TIMEOUT_MS must be between ${MIN_LLM_TIMEOUT_MS} and ${MAX_LLM_TIMEOUT_MS}.`,
    );
  }

  return {
    port: parsePositiveInteger(
      readTrimmedEnvironmentValue("PORT"),
      DEFAULT_PORT,
      "PORT",
    ),
    databaseUrl,
    llmApiKey,
    llmTimeoutMs,
    allowedOrigins: parseAllowedOrigins(
      readTrimmedEnvironmentValue("ALLOWED_ORIGIN"),
      isProduction,
    ),
    isProduction,
  };
}

export function validateRuntimeEnvironment(): RuntimeConfig {
  const config = getRuntimeConfig();

  if (!config.databaseUrl) {
    throw new Error("DATABASE_URL is required.");
  }

  if (!config.llmApiKey) {
    throw new Error(
      "GROQ_API_KEY or LLM_API_KEY is required.",
    );
  }

  return config;
}