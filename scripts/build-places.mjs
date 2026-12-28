// Builds data/places.json.gz, the place list behind the "Add a country or city" suggestions.
//
// Source: GeoNames (https://www.geonames.org), CC BY 4.0. Download these three files into one folder:
//   https://download.geonames.org/export/dump/countryInfo.txt
//   https://download.geonames.org/export/dump/admin1CodesASCII.txt
//   https://download.geonames.org/export/dump/cities5000.zip   (unzip it: cities5000.txt)
// then run:  node scripts/build-places.mjs <that folder>
//
// Output: every country, every state or region (GeoNames "admin1"), and every city or town of 5,000+ people,
// plus a time zone -> country map used to put the visitor's own country first.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: node scripts/build-places.mjs <folder with the GeoNames files>");
  process.exit(1);
}
const rows = (file) =>
  readFileSync(path.join(dir, file), "utf8")
    .split("\n")
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("\t"));

// Names people type that GeoNames doesn't use. Two-letter codes that are also words or states (CA, IN…) are left out.
const ALIASES = {
  US: ["USA", "US", "America", "United States of America"],
  GB: ["UK", "Britain", "Great Britain"],
  AE: ["UAE"],
  NL: ["Holland", "The Netherlands"],
  CZ: ["Czech Republic"],
  CI: ["Côte d'Ivoire"],
  KR: ["Korea"],
  SA: ["KSA"],
  CD: ["DR Congo", "DRC", "Congo-Kinshasa"],
  CG: ["Congo", "Congo-Brazzaville"],
  TR: ["Türkiye"],
  MM: ["Burma"],
  SZ: ["Swaziland"],
  CV: ["Cape Verde"],
  MK: ["Macedonia"],
  TL: ["East Timor"],
  PS: ["Palestine"],
};
// Shorter or current names for display.
const RENAME = { NL: "Netherlands", TL: "Timor-Leste", PS: "Palestine" };
// Countries that no longer exist, and places with no people.
const SKIP_COUNTRIES = new Set(["CS", "AN"]);
// Neighbourhoods, historical, abandoned and destroyed places.
const SKIP_FEATURES = new Set(["PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"]);

const countries = [];
const countryCodes = new Set();
for (const c of rows("countryInfo.txt")) {
  const [code, , , , name, , , population] = c;
  if (SKIP_COUNTRIES.has(code) || Number(population) === 0) continue;
  countryCodes.add(code);
  countries.push([code, RENAME[code] ?? name, Number(population), ALIASES[code] ?? []]);
}

// Cities first: their populations also size each region.
const regionPop = new Map();
const tzPop = new Map();
const seenCity = new Map();
for (const c of rows("cities5000.txt")) {
  const [id, name, ascii, , , , , feature, cc, , admin1, , , , population, , , timezone] = c;
  if (SKIP_FEATURES.has(feature) || !countryCodes.has(cc)) continue;
  const pop = Number(population) || 0;
  const regionKey = `${cc}.${admin1}`;
  regionPop.set(regionKey, (regionPop.get(regionKey) ?? 0) + pop);
  if (timezone) {
    const byCountry = tzPop.get(timezone) ?? new Map();
    byCountry.set(cc, (byCountry.get(cc) ?? 0) + pop);
    tzPop.set(timezone, byCountry);
  }
  // One entry per name within a region: keep the bigger place.
  const key = `${regionKey}|${name.toLowerCase()}`;
  const prev = seenCity.get(key);
  if (prev && prev[5] >= pop) continue;
  seenCity.set(key, [Number(id), name, ascii !== name ? ascii : 0, cc, admin1, pop]);
}
const cities = [...seenCity.values()];

const regions = [];
for (const r of rows("admin1CodesASCII.txt")) {
  const [code, name, ascii] = r;
  const [cc, admin1] = code.split(".");
  if (!countryCodes.has(cc)) continue;
  regions.push([cc, admin1, name, ascii !== name ? ascii : 0, regionPop.get(code) ?? 0]);
}

const tz = {};
for (const [zone, byCountry] of tzPop) tz[zone] = [...byCountry].sort((a, b) => b[1] - a[1])[0][0];

const out = {
  source: "GeoNames (https://www.geonames.org), CC BY 4.0",
  built: new Date().toISOString().slice(0, 10),
  // [code, name, population, aliases]
  countries,
  // [countryCode, admin1Code, name, asciiName or 0, population of its towns]
  regions,
  // [geonameId, name, asciiName or 0, countryCode, admin1Code, population]
  cities,
  // time zone -> country code
  tz,
};
mkdirSync("data", { recursive: true });
const json = JSON.stringify(out);
writeFileSync("data/places.json.gz", gzipSync(json, { level: 9 }));
console.log(
  `countries ${countries.length}, regions ${regions.length}, cities ${cities.length}, time zones ${Object.keys(tz).length}; ` +
    `${(json.length / 1e6).toFixed(1)} MB JSON, ${(gzipSync(json, { level: 9 }).length / 1e6).toFixed(2)} MB gzipped`,
);
