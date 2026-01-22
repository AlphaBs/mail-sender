import { swaggerUI } from "@hono/swagger-ui";
import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  getAppExecutions,
  getTesters,
  getUsersLatestExecution,
  getUsersNoExecutionToday,
  getNoExecutionTodayEmailHtml,
  sendNoExecutionTodayEmails,
} from "./service";
import { readMailText, sendGmailMail } from "./mailer";

const app = new OpenAPIHono();

const testerStatusSchema = z.enum([
  "pending",
  "verified",
  "completed",
  "dropped",
]);
const testerSchema = z
  .object({
    id: z.string(),
    appId: z.string(),
    userId: z.string(),
    referralHash: z.string(),
    status: testerStatusSchema,
    verifiedAt: z.string().datetime().nullable(),
    retentionEndsAt: z.string().datetime().nullable(),
    droppedAt: z.string().datetime().nullable(),
    joinedAt: z.string().datetime(),
  })
  .openapi("Tester");

const userSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    emailVerified: z.boolean(),
    image: z.string().nullable(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .openapi("User");

const appExecutionSchema = z
  .object({
    id: z.string(),
    appId: z.string(),
    testerId: z.string(),
    verificationMethod: z.enum([
      "install_referrer",
      "google_login",
      "manual",
    ]),
    deviceInfo: z.record(z.string(), z.unknown()).nullable(),
    executedAt: z.string().datetime(),
  })
  .openapi("AppExecution");

const mailRequestSchema = z.object({
  to: z.string().email(),
  subject: z.string().optional(),
});

const mailResponseSchema = z.object({
  accepted: z.array(z.string()),
  messageId: z.string(),
});

const mailTemplateSchema = z.string();
const mailTemplatePreviewQuerySchema = z.object({
  email: z.string().email(),
});

const noExecutionEmailResultSchema = z.object({
  emails: z.array(z.string()),
  results: z.array(mailResponseSchema),
});

app.doc("/openapi.json", {
  openapi: "3.0.0",
  info: {
    title: "Mail Sender API",
    version: "1.0.0",
  },
});

app.get("/swagger", swaggerUI({ url: "/openapi.json" }));

app.openapi(
  createRoute({
    method: "get",
    path: "/health",
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({ ok: z.boolean() }),
          },
        },
      },
    },
  }),
  (c) => c.json({ ok: true }),
);

app.openapi(
  createRoute({
    method: "get",
    path: "/testers",
    responses: {
      200: {
        description: "List of testers",
        content: {
          "application/json": {
            schema: z.object({
              testers: z.array(testerSchema),
            }),
          },
        },
      },
    },
  }),
  async (c) => {
  const testers = await getTesters();

  return c.json({ testers });
  },
);

app.openapi(
  createRoute({
    method: "get",
    path: "/testers/no-execution-today",
    responses: {
      200: {
        description: "List of testers",
        content: {
          "application/json": {
            schema: z.object({
              users: z.array(userSchema),
            }),
          },
        },
      },
    },
  }),
  async (c) => {
  const users = await getUsersNoExecutionToday();

  return c.json({ users });
  },
);

app.openapi(
  createRoute({
    method: "get",
    path: "/testers/latest-execution",
    responses: {
      200: {
        description: "List of testers with last execution time",
        content: {
          "application/json": {
            schema: z.object({
              users: z.array(userSchema),
            }),
          },
        },
      },
    },
  }),
  async (c) => {
  const users = await getUsersLatestExecution();

  return c.json({ users });
  },
);

app.openapi(
  createRoute({
    method: "get",
    path: "/app-executions",
    responses: {
      200: {
        description: "List of app executions",
        content: {
          "application/json": {
            schema: z.object({
              appExecutions: z.array(appExecutionSchema),
            }),
          },
        },
      },
    },
  }),
  async (c) => {
  const appExecutions = await getAppExecutions();

  return c.json({ appExecutions });
  },
);

app.openapi(
  createRoute({
    method: "post",
    path: "/emails/send",
    request: {
      body: {
        content: {
          "application/json": {
            schema: mailRequestSchema,
          },
        },
        required: true,
      },
    },
    responses: {
      200: {
        description: "Email sent",
        content: {
          "application/json": {
            schema: mailResponseSchema,
          },
        },
      },
    },
  }),
  async (c) => {
    const { to, subject } = c.req.valid("json");
    const result: { accepted: string[]; messageId: string } =
      await sendGmailMail({ to, subject });

    return c.json(result);
  },
);

app.openapi(
  createRoute({
    method: "get",
    path: "/emails/template",
    responses: {
      200: {
        description: "Mail template content",
        content: {
          "text/html": {
            schema: mailTemplateSchema,
          },
        },
      },
    },
  }),
  async (c) => {
    const text = await readMailText();
    return c.html(text);
  },
);

app.openapi(
  createRoute({
    method: "get",
    path: "/emails/template/no-execution-today",
    request: {
      query: mailTemplatePreviewQuerySchema,
    },
    responses: {
      200: {
        description: "Mail template with app list for user",
        content: {
          "text/html": {
            schema: mailTemplateSchema,
          },
        },
      },
    },
  }),
  async (c) => {
    const { email } = c.req.valid("query");
    const html = await getNoExecutionTodayEmailHtml(email);
    return c.html(html);
  },
);

app.openapi(
  createRoute({
    method: "post",
    path: "/emails/send/no-execution-today",
    responses: {
      200: {
        description: "Emails sent to users without execution today",
        content: {
          "application/json": {
            schema: noExecutionEmailResultSchema,
          },
        },
      },
    },
  }),
  async (c) => {
    const result = await sendNoExecutionTodayEmails();
    return c.json(result);
  },
);

export default app;
