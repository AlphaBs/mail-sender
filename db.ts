import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const connectionUrl = process.env.DB_CONNECTION_URL;

if (!connectionUrl) {
  throw new Error("DB_CONNECTION_URL is not set");
}

export const queryClient = postgres(connectionUrl, { max: 1 });
export const db = drizzle(queryClient, { schema });
