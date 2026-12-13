import {
  Pool,
  type PoolClient,
  type QueryResultRow,
} from "pg";
import { getRuntimeConfig } from "../config";

let pool: Pool | undefined;

function getDatabaseUrl(): string {
  const config = getRuntimeConfig();

  if (!config.databaseUrl) {
    throw new Error(
      "DATABASE_URL is required. Add it to the host environment or apps/api/.env.",
    );
  }

  return config.databaseUrl;
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: getDatabaseUrl(),
      ssl: getDatabaseUrl().includes("localhost")
        ? undefined
        : { rejectUnauthorized: false },
    });
  }

  return pool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
) {
  return getPool().query<T>(text, values);
}

export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}