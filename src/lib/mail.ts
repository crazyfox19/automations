import "server-only";
import { appendFile } from "node:fs/promises";
import { createTransport, type Transporter } from "nodemailer";

export type Mail = { to: string; subject: string; html: string; text: string };

let gmail: Transporter | undefined;

function transport(user: string, pass: string) {
  return (gmail ??= createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
    connectionTimeout: 15_000,
    socketTimeout: 30_000,
  }));
}

async function deliver(mail: Mail) {
  // Only the live site sends real emails. EMAIL_LOG makes a local production build write them down too.
  const log = process.env.EMAIL_LOG || (process.env.NODE_ENV === "production" ? "" : "emails.log");
  if (log) return appendFile(log, `${JSON.stringify({ at: new Date().toISOString(), ...mail })}\n`);

  const user = process.env.JOBSEARCH_GMAIL_ADDRESS;
  const pass = process.env.JOBSEARCH_GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("JOBSEARCH_GMAIL_ADDRESS or JOBSEARCH_GMAIL_APP_PASSWORD is not set");
  await transport(user, pass).sendMail({ from: { name: "Job Search", address: user }, ...mail });
}

/**
 * Sends an email from the app's Gmail without making the request wait: how long an answer takes, or that it failed,
 * would tell a stranger whether an email address has an account.
 */
export function sendMail(mail: Mail) {
  void deliver(mail).catch((error) => console.error("sending an email failed", error instanceof Error ? error.message : error));
}
