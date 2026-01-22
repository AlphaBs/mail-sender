import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { userTable } from "./auth";
import { db } from "./db";
import { readMailText, sendGmailMail } from "./mailer";
import { appExecutionTable, appTable, testerTable } from "./schema";

type TesterRecord = typeof testerTable.$inferSelect;
type AppExecutionRecord = typeof appExecutionTable.$inferSelect;
type UserRecord = typeof userTable.$inferSelect;
type NoExecutionUser = {
  appId: string;
  appTitle: string;
  packageName: string;
  email: string;
};
type NoExecutionApp = Pick<NoExecutionUser, "appId" | "appTitle" | "packageName">;

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const renderNoExecutionMail = (template: string, apps: NoExecutionApp[]) => {
  const listItems =
    apps.length === 0
      ? "<li>앱 정보를 찾을 수 없습니다.</li>"
      : apps
          .map(
            (app) =>
              `<li style="margin-bottom: 6px;">` +
              `<a href="https://didimapp.com/apps/${encodeURIComponent(
                app.appId,
              )}" target="_blank" rel="noopener noreferrer" style="color: #2563eb; text-decoration: underline;">` +
              `<strong>${escapeHtml(app.appTitle)}</strong>` +
              `</a>` +
              `<span style="color: #64748b;"> (${escapeHtml(
                app.packageName,
              )})</span>` +
              `<div style="color: #94a3b8; font-size: 0.75rem;">` +
              `App ID: ${escapeHtml(app.appId)}` +
              `</div>` +
              `</li>`,
          )
          .join("");

  return template.replace("{{APP_LIST}}", listItems);
};

const buildNoExecutionAppsByEmail = (users: NoExecutionUser[]) => {
  const usersByEmail = new Map<string, Map<string, NoExecutionApp>>();

  for (const user of users) {
    const apps =
      usersByEmail.get(user.email) ?? new Map<string, NoExecutionApp>();
    apps.set(user.appId, {
      appId: user.appId,
      appTitle: user.appTitle,
      packageName: user.packageName,
    });
    usersByEmail.set(user.email, apps);
  }

  return usersByEmail;
};

const getNoExecutionAppsForEmail = (
  users: NoExecutionUser[],
  email: string,
) => {
  const appsByEmail = buildNoExecutionAppsByEmail(users);
  return Array.from(appsByEmail.get(email)?.values() ?? []);
};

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

export const getUsersNoExecutionToday = async (): Promise<NoExecutionUser[]> => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfToday.getDate() + 1);

  const rows = await db
    .select({
      appId: testerTable.appId,
      appTitle: appTable.title,
      packageName: appTable.packageName,
      email: userTable.email,
    })
    .from(testerTable)
    .innerJoin(appTable, eq(appTable.id, testerTable.appId))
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

  return rows.map((row) => ({
    appId: row.appId,
    appTitle: row.appTitle,
    packageName: row.packageName,
    email: row.email,
  }));
};

export const sendNoExecutionTodayEmails = async () => {
  const users = await getUsersNoExecutionToday();
  const usersByEmail = buildNoExecutionAppsByEmail(users);

  const template = await readMailText();
  const payloads = Array.from(usersByEmail.entries()).map(([email, apps]) => ({
    email,
    html: renderNoExecutionMail(template, Array.from(apps.values())),
  }));

  const results = await Promise.all(
    payloads.map(({ email, html }) =>
      sendGmailMail({
        to: email,
        subject: "Quick reminder: complete today's execution",
        html,
      }),
    ),
  );

  return { emails: payloads.map((payload) => payload.email), results };
};

export const getNoExecutionTodayEmailHtml = async (email: string) => {
  const users = await getUsersNoExecutionToday();
  const apps = getNoExecutionAppsForEmail(users, email);
  const template = await readMailText();
  return renderNoExecutionMail(template, apps);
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
