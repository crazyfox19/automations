import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

// Place suggestions for the search form, from data/places.json.gz (GeoNames, CC BY 4.0;
// rebuild with scripts/build-places.mjs). Loaded once per server process, on first use.

export type PlaceKind = "country" | "region" | "city";

/** What a search stores for each chosen place, and what n8n reads. */
export type Place = {
  id: string;
  kind: PlaceKind;
  name: string;
  /** State or region; null for countries and regions themselves. */
  region: string | null;
  country: string;
  /** ISO 3166-1 alpha-2, upper case. */
  countryCode: string;
  label: string;
  /** Other names for the country (USA, UK…), for matching job locations. */
  countryAliases: string[];
};

export type Suggestion = { id: string; label: string; name: string; detail: string };

type Entry = Place & {
  /** The name shown in the suggestion list: "Lagos State" for the state, "Lagos" for the city. */
  title: string;
  key: string;
  alt: string | null;
  /** Normalized words of the region, country and its aliases, for "Delaware US" style queries. */
  context: string[];
  rank: number;
};

type Data = {
  countries: [string, string, number, string[]][];
  regions: [string, string, string, string | 0, number][];
  cities: [number, string, string | 0, string, string, number][];
  tz: Record<string, string>;
};

const MAX_SUGGESTIONS = 8;
const KIND_LABEL: Record<PlaceKind, string> = { country: "Country", region: "State or region", city: "City" };
// Words that join a place to its country in a query ("Delaware in US").
const JOINERS = new Set(["in", "of"]);

// What a country calls its first-level regions, where they are all one kind. A region that shares its name
// with a city inside it is labelled with this word ("Lagos State, Nigeria" next to the city "Lagos, Nigeria"),
// and the word also finds regions in queries ("Washington state"). Elsewhere the word is "region".
const REGION_WORD: Record<string, string> = {
  ...Object.fromEntries(["NG", "US", "BR", "MX", "AU"].map((cc) => [cc, "State"])),
  ...Object.fromEntries(["TR", "NL", "CA", "AR", "IR", "DZ", "AO", "BG", "AF", "CU"].map((cc) => [cc, "Province"])),
  ...Object.fromEntries(["EG", "IQ", "SY", "JO", "YE", "KW", "OM", "BH", "LB", "TN"].map((cc) => [cc, "Governorate"])),
  ...Object.fromEntries(["KE", "SE", "NO", "LT"].map((cc) => [cc, "County"])),
  JP: "Prefecture",
  AE: "Emirate",
};
// Regions that are not of their country's usual kind.
const NOT_USUAL_KIND = new Set(["MX:Mexico City"]);

function regionWord(cc: string, name: string) {
  return (!NOT_USUAL_KIND.has(`${cc}:${name}`) && REGION_WORD[cc]) || "region";
}

export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

let cache: { entries: Entry[]; byId: Map<string, Entry>; tz: Record<string, string> } | null = null;

function load() {
  if (cache) return cache;
  const file = path.join(process.cwd(), "data", "places.json.gz");
  const data: Data = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8"));

  const countries = new Map<string, { name: string; aliases: string[] }>();
  const entries: Entry[] = [];
  const words = (...parts: (string | null)[]) => [...new Set(parts.filter(Boolean).flatMap((p) => normalize(p!).split(" ")))];

  for (const [code, name, population, aliases] of data.countries) {
    countries.set(code, { name, aliases });
    entries.push({
      id: `c:${code}`,
      kind: "country",
      name,
      region: null,
      country: name,
      countryCode: code,
      label: name,
      countryAliases: aliases,
      title: name,
      key: normalize(name),
      // An alias like "USA" also finds the country by name.
      alt: null,
      context: words(...aliases, code),
      // Countries come before towns of the same name ("Georgia", "Ni" -> Nigeria).
      rank: Math.log10(population + 10) + 1.7,
    });
    for (const alias of aliases) {
      entries.push({ ...entries[entries.length - 1], key: normalize(alias), id: `c:${code}`, rank: Math.log10(population + 10) + 1.7 });
    }
  }

  const regionNames = new Map<string, string>();
  for (const [cc, admin1, name] of data.regions) regionNames.set(`${cc}.${admin1}`, name);
  // Regions with a city of the same name inside them (Lagos, Istanbul): the city's label leaves the region
  // out ("Lagos, Nigeria"), so the region's label needs its kind to tell the two apart.
  const sharesCityName = new Set<string>();
  for (const [, name, , cc, admin1] of data.cities) {
    const regionName = regionNames.get(`${cc}.${admin1}`);
    if (regionName && normalize(regionName) === normalize(name)) sharesCityName.add(`${cc}.${admin1}`);
  }

  for (const [cc, admin1, name, ascii, population] of data.regions) {
    const country = countries.get(cc);
    if (!country) continue;
    const word = regionWord(cc, name);
    const title = sharesCityName.has(`${cc}.${admin1}`) ? `${name} ${word}` : name;
    entries.push({
      id: `r:${cc}.${admin1}`,
      kind: "region",
      name,
      region: null,
      country: country.name,
      countryCode: cc,
      label: `${title}, ${country.name}`,
      countryAliases: country.aliases,
      title,
      key: normalize(name),
      alt: ascii ? normalize(ascii) : null,
      context: words(country.name, ...country.aliases, cc, word),
      // Weighted down, so a big city comes before the region that shares its name (Lagos, São Paulo).
      rank: Math.log10(population * 0.25 + 10),
    });
  }

  for (const [id, name, ascii, cc, admin1, population] of data.cities) {
    const country = countries.get(cc);
    if (!country) continue;
    const regionName = regionNames.get(`${cc}.${admin1}`) ?? null;
    const region = regionName && normalize(regionName) !== normalize(name) ? regionName : null;
    entries.push({
      id: `p:${id}`,
      kind: "city",
      name,
      region,
      country: country.name,
      countryCode: cc,
      label: [name, region, country.name].filter(Boolean).join(", "),
      countryAliases: country.aliases,
      title: name,
      key: normalize(name),
      alt: ascii ? normalize(ascii) : null,
      context: words(regionName, country.name, ...country.aliases, cc),
      rank: Math.log10(population + 10),
    });
  }

  const byId = new Map<string, Entry>();
  for (const e of entries) if (!byId.has(e.id)) byId.set(e.id, e);
  cache = { entries, byId, tz: data.tz };
  return cache;
}

/** Loads the list ahead of the first query (about half a second), when someone opens the place box. */
export function warmPlaces() {
  load();
}

function toSuggestion(e: Entry): Suggestion {
  const where = e.kind === "country" ? "" : ` · ${[e.region, e.country].filter(Boolean).join(", ")}`;
  return { id: e.id, label: e.label, name: e.title, detail: `${KIND_LABEL[e.kind]}${where}` };
}

/**
 * Up to 8 places whose name starts with the query. Words after the name narrow it to a region or country
 * ("Delaware US", "Paris, France", "Dover Delaware"). Places in the visitor's country (from their time zone)
 * come first among similar ones.
 */
export function suggestPlaces(query: string, timeZone?: string): Suggestion[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const { entries, tz } = load();
  const home = timeZone ? tz[timeZone] : undefined;
  const words = q.split(" ");

  // Longest name first: "san francisco" is a name; "paris france" is a name plus a country.
  for (let k = words.length; k >= 1; k--) {
    const name = words.slice(0, k).join(" ");
    const rest = words.slice(k).filter((w) => !JOINERS.has(w));
    const best = new Map<string, { entry: Entry; score: number }>();
    for (const e of entries) {
      const hit = e.key.startsWith(name) || (e.alt !== null && e.alt.startsWith(name));
      if (!hit) continue;
      if (rest.length > 0 && !rest.every((w) => e.context.some((c) => c.startsWith(w)))) continue;
      const exact = e.key === name || e.alt === name;
      const score = e.rank + (exact ? 3 : 0) + (home && e.countryCode === home ? 1.3 : 0);
      const prev = best.get(e.id);
      if (!prev || prev.score < score) best.set(e.id, { entry: e, score });
    }
    if (best.size > 0) {
      return [...best.values()]
        .sort((a, b) => b.score - a.score || a.entry.label.localeCompare(b.entry.label))
        .slice(0, MAX_SUGGESTIONS)
        .map((b) => toSuggestion(b.entry));
    }
  }
  return [];
}

/** The stored form of each chosen place, or null when any id is unknown. */
export function resolvePlaces(ids: string[]): Place[] | null {
  const { byId } = load();
  const places: Place[] = [];
  for (const id of ids) {
    const e = byId.get(id);
    if (!e) return null;
    places.push({
      id: e.id,
      kind: e.kind,
      name: e.name,
      region: e.region,
      country: e.country,
      countryCode: e.countryCode,
      label: e.label,
      countryAliases: e.countryAliases,
    });
  }
  return places;
}
