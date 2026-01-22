import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

type EnvBindings = {
  DB_CONNECTION_URL?: string;
};

type DbClient = ReturnType<typeof drizzle>;

const globalForDb = globalThis as unknown as {
  __dbClient?: DbClient;
  __sqlClient?: ReturnType<typeof postgres>;
};

const getConnectionUrl = (env?: EnvBindings) => {
  return env?.DB_CONNECTION_URL ?? process.env.DB_CONNECTION_URL;
};

export const getDb = (env?: EnvBindings) => {
  if (globalForDb.__dbClient) {
    return globalForDb.__dbClient;
  }

  const connectionUrl = getConnectionUrl(env);
  if (!connectionUrl) {
    throw new Error("DB_CONNECTION_URL is not set.");
  }

  const sql = postgres(connectionUrl, { max: 1 });
  const db = drizzle(sql);

  globalForDb.__sqlClient = sql;
  globalForDb.__dbClient = db;

  return db;
};
