import "server-only";

const MODEL = "anthropic/claude-sonnet-5.5";
/** Shorter than RESERVED_MS in limits.ts, so a letter's or a check's place in the daily count outlives the writing. */
const TIMEOUT_MS = 60_000;

/** Reads the model's JSON, also when it wrote real line breaks inside a string. */
function parseJson(text: string): Record<string, unknown> | null {
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  const escaped = json.replace(/"(?:[^"\\]|\\[\s\S])*"/g, (string) =>
    string.replace(/\r?\n/g, "\\n").replace(/\t/g, "\\t"),
  );
  try {
    return JSON.parse(escaped);
  } catch {
    return null;
  }
}

/**
 * Asks the model for JSON. Null when it sent something else. Throws when it could not be reached.
 * Claude Sonnet 5.5 ignores the temperature today, so nothing may rely on it for steady answers.
 */
export async function askAi(system: string, user: string, maxTokens: number, temperature = 1) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      temperature,
      reasoning: { effort: "low" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`OpenRouter answered ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  return parseJson(data.choices?.[0]?.message?.content ?? "");
}
