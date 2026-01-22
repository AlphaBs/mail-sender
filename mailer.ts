import { readFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

const getRequiredEnv = (key: string) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

type SendMailInput = {
  to: string;
  subject?: string;
  html?: string;
};

export const readMailText = async () => {
  const mailPath = path.resolve(
    process.cwd(),
    process.env.MAIL_HTML_PATH ?? "mail.html",
  );
  return readFile(mailPath, "utf-8");
};

export const sendGmailMail = async ({
  to,
  subject,
  html,
}: SendMailInput): Promise<{ accepted: string[]; messageId: string }> => {
  const user = getRequiredEnv("GMAIL_USER");
  const pass = getRequiredEnv("GMAIL_APP_PASSWORD");
  const fromName = process.env.GMAIL_FROM_NAME ?? "Mail Sender";
  const mailHtml = html ?? (await readMailText());

  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  const info = await transport.sendMail({
    from: `${fromName} <${user}>`,
    to,
    subject: subject ?? "Hello from Mail Sender",
    html: mailHtml,
  });

  const accepted: string[] = (info.accepted ?? []).map((entry) =>
    typeof entry === "string" ? entry : entry.address,
  );

  return { accepted, messageId: info.messageId };
};
