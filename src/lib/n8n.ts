import "server-only";

/**
 * Calls one of the n8n webhooks. N8N_WEBHOOK_URL is the search webhook (…/webhook/job-search); the others sit
 * beside it. n8n checks X-Webhook-Secret, so only this site can start its workflows.
 */
export async function callN8n(webhook: "job-search" | "cv-read", body: unknown, timeoutMs: number) {
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!secret) throw new Error("N8N_WEBHOOK_SECRET is not set");
  return fetch(new URL(webhook, process.env.N8N_WEBHOOK_URL), {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Webhook-Secret": secret },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
}
