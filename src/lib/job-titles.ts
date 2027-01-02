import data from "./job-titles.json";

/** One choice in the "Jobs you want" drop-down. `terms` decide which job ads match it (see job-titles.json). */
export type JobTitle = { label: string; terms: string[]; exclude?: string[]; q?: string };
export type JobTitleGroup = { name: string; titles: JobTitle[] };

export const JOB_TITLE_GROUPS: JobTitleGroup[] = data.groups;
export const JOB_TITLES: JobTitle[] = JOB_TITLE_GROUPS.flatMap((g) => g.titles);

const byLabel = new Map(JOB_TITLES.map((t) => [t.label.toLowerCase(), t]));

/** The list's own spelling of a label, or null when it isn't on the list. */
export function findJobTitle(label: string): JobTitle | null {
  return byLabel.get(label.trim().toLowerCase()) ?? null;
}

/** Common spellings joined into one word: front-end and front end → frontend. Takes lower case. */
export function joinSpellings(text: string) {
  return text
    .replace(/front[\s-]*end/g, "frontend")
    .replace(/back[\s-]*end/g, "backend")
    .replace(/full[\s-]*stack/g, "fullstack")
    .replace(/dev[\s-]*ops/g, "devops")
    .replace(/\be[\s-]*learning\b/g, "elearning")
    .replace(/pre[\s-]*sales/g, "presales");
}

/**
 * Words of a job title in order, lower case, with common spellings joined (front-end → frontend,
 * Node.js → nodejs) and a trailing "s" dropped from longer words. The n8n workflows use the same rules.
 */
export function titleWords(text: string): string[] {
  const plain = String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const s = joinSpellings(plain)
    .replace(/node\.?js/g, "nodejs")
    .replace(/\.net\b/g, " dotnet")
    .replace(/c#/g, "csharp")
    .replace(/c\+\+/g, "cplusplus")
    .replace(/fp\s*&\s*a\b/g, "fpa")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return s
    .split(" ")
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));
}

/** The phrase's words appear in the title in the same order, with at most one other word between each. */
function hasPhrase(words: string[], phrase: string) {
  const need = titleWords(phrase);
  if (need.length === 0) return false;
  const from = (k: number, start: number): boolean => {
    if (k === need.length) return true;
    const end = k === 0 ? words.length : Math.min(words.length, start + 2);
    for (let i = start; i < end; i++) if (words[i] === need[k] && from(k + 1, i + 1)) return true;
    return false;
  };
  return from(0, 0);
}

/** Whether a job ad's title belongs to this choice. */
export function matchesTitle(choice: JobTitle, adTitle: string): boolean {
  const words = titleWords(adTitle);
  if (!choice.terms.some((t) => hasPhrase(words, t))) return false;
  return !(choice.exclude ?? []).some((t) => hasPhrase(words, t));
}
