import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  index,
  uniqueIndex,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { userTable } from "./auth";

export const appTable = pgTable(
  "app",
  {
    id: text().primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => userTable.id, { onDelete: "cascade" }),
    packageName: text("package_name").notNull().unique(),
    title: text().notNull(),
    iconUrl: text("icon_url"),
    description: text(),
    shortDescription: text("short_description"),
    apiSecret: text("api_secret").notNull(),
    targetTesters: integer("target_testers").default(20).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    index("app_ownerId_idx").on(table.ownerId),
    index("app_isActive_idx").on(table.isActive),
  ],
);

export const appScreenshotTable = pgTable(
  "app_screenshot",
  {
    id: text().primaryKey(),
    appId: text("app_id")
      .notNull()
      .references(() => appTable.id, { onDelete: "cascade" }),
    url: text().notNull(),
    order: integer().default(0).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    index("appScreenshot_appId_order_idx").on(table.appId, table.order),
  ],
);

export const testerTable = pgTable(
  "tester",
  {
    id: text().primaryKey(),
    appId: text("app_id")
      .notNull()
      .references(() => appTable.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => userTable.id, { onDelete: "cascade" }),
    referralHash: text("referral_hash").notNull().unique(),
    status: text({ enum: ["pending", "verified", "completed", "dropped"] })
      .default("pending")
      .notNull(),
    verifiedAt: timestamp("verified_at", { mode: "date" }),
    retentionEndsAt: timestamp("retention_ends_at", { mode: "date" }),
    droppedAt: timestamp("dropped_at", { mode: "date" }),
    joinedAt: timestamp("joined_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("tester_appId_userId_idx").on(table.appId, table.userId),
    index("tester_appId_status_idx").on(table.appId, table.status),
    index("tester_userId_idx").on(table.userId),
  ],
);

export const appExecutionTable = pgTable(
  "app_execution",
  {
    id: text().primaryKey(),
    appId: text("app_id")
      .notNull()
      .references(() => appTable.id, { onDelete: "cascade" }),
    testerId: text("tester_id")
      .notNull()
      .references(() => testerTable.id, { onDelete: "cascade" }),
    verificationMethod: text("verification_method", {
      enum: ["install_referrer", "google_login", "manual"],
    }).notNull(),
    deviceInfo: jsonb("device_info").$type<Record<string, unknown>>(),
    executedAt: timestamp("executed_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => [
    index("appExecution_testerId_executedAt_idx").on(
      table.testerId,
      table.executedAt,
    ),
    index("appExecution_appId_executedAt_idx").on(
      table.appId,
      table.executedAt,
    ),
  ],
);

export const appRelations = relations(appTable, ({ one, many }) => ({
  owner: one(userTable, {
    fields: [appTable.ownerId],
    references: [userTable.id],
  }),
  screenshots: many(appScreenshotTable),
  testers: many(testerTable),
  executions: many(appExecutionTable),
}));

export const appScreenshotRelations = relations(
  appScreenshotTable,
  ({ one }) => ({
    app: one(appTable, {
      fields: [appScreenshotTable.appId],
      references: [appTable.id],
    }),
  }),
);

export const testerRelations = relations(testerTable, ({ one, many }) => ({
  app: one(appTable, {
    fields: [testerTable.appId],
    references: [appTable.id],
  }),
  user: one(userTable, {
    fields: [testerTable.userId],
    references: [userTable.id],
  }),
  executions: many(appExecutionTable),
}));

export const appExecutionRelations = relations(
  appExecutionTable,
  ({ one }) => ({
    app: one(appTable, {
      fields: [appExecutionTable.appId],
      references: [appTable.id],
    }),
    tester: one(testerTable, {
      fields: [appExecutionTable.testerId],
      references: [testerTable.id],
    }),
  }),
);