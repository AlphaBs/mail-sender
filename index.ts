import { Hono } from "hono";
import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { getDb } from "./db";
import { appExecutionTable, testerTable } from "./schema";

type Env = {
  DB_CONNECTION_URL: string;
};

const app = new Hono<{ Bindings: Env }>();

const getTodayUtcRange = () => {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 1);
  return { start, end };
};

app.get("/", (c) => {
  return c.json({ message: "Hello from Hono on Cloudflare Workers!" });
});

app.get("/testers/no-execution-today", async (c) => {
  const db = getDb(c.env);
  const { start, end } = getTodayUtcRange();

  const rows = await db
    .select({ tester: testerTable })
    .from(testerTable)
    .leftJoin(
      appExecutionTable,
      and(
        eq(appExecutionTable.testerId, testerTable.id),
        gte(appExecutionTable.executedAt, start),
        lt(appExecutionTable.executedAt, end),
      ),
    )
    .where(isNull(appExecutionTable.id));

  return c.json({ data: rows.map((row) => row.tester) });
});

export default app;
