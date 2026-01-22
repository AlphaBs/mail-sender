import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { userTable } from "./auth";
import { db } from "./db";
import { sendGmailMail } from "./mailer";
import { appExecutionTable, testerTable } from "./schema";

type TesterRecord = typeof testerTable.$inferSelect;
type AppExecutionRecord = typeof appExecutionTable.$inferSelect;
type UserRecord = typeof userTable.$inferSelect;

const serializeTester = (tester: TesterRecord) => ({
  ...tester,
  verifiedAt: tester.verifiedAt?.toISOString() ?? null,
  retentionEndsAt: tester.retentionEndsAt?.toISOString() ?? null,
  droppedAt: tester.droppedAt?.toISOString() ?? null,
  joinedAt: tester.joinedAt.toISOString(),
});

const serializeAppExecution = (execution: AppExecutionRecord) => ({
  ...execution,
  executedAt: execution.executedAt.toISOString(),
});

const serializeUser = (user: UserRecord) => ({
  ...user,
  createdAt: user.createdAt.toISOString(),
  updatedAt: user.updatedAt.toISOString(),
});

export const getTesters = async () => {
  const rows = await db.select().from(testerTable);
  return rows.map((row) => serializeTester(row));
};

export const getUsersNoExecutionToday = async () => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfToday.getDate() + 1);

  const rows = await db
    .select({ user: userTable })
    .from(testerTable)
    .innerJoin(userTable, eq(userTable.id, testerTable.userId))
    .leftJoin(
      appExecutionTable,
      and(
        eq(appExecutionTable.testerId, testerTable.id),
        gte(appExecutionTable.executedAt, startOfToday),
        lt(appExecutionTable.executedAt, startOfTomorrow),
      ),
    )
    .where(isNull(appExecutionTable.id));

  return rows.map((row) => serializeUser(row.user));
};

export const sendNoExecutionTodayEmails = async () => {
  const users = await getUsersNoExecutionToday();
  const uniqueEmails = Array.from(new Set(users.map((user) => user.email)));

  const results = await Promise.all(
    uniqueEmails.map((email) =>
      sendGmailMail({
        to: email,
        subject: "Quick reminder: complete today's execution",
      }),
    ),
  );

  return { emails: uniqueEmails, results };
};

export const getUsersLatestExecution = async () => {
  const rows = await db
    .select({ user: userTable })
    .from(testerTable)
    .innerJoin(userTable, eq(userTable.id, testerTable.userId))
    .innerJoin(appExecutionTable, eq(appExecutionTable.testerId, testerTable.id))
    .groupBy(userTable.id);

  return rows.map((row) => serializeUser(row.user));
};

export const getAppExecutions = async () => {
  const rows = await db.select().from(appExecutionTable);
  return rows.map((row) => serializeAppExecution(row));
};
