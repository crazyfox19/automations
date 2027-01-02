// Puts n8n/scoring/{rubric,facts,ask}.js into the Code nodes that score jobs and read CVs, in the two workflow files.
// npm run scoring:build      With --check it changes nothing and fails when a workflow is out of date.
import { readFileSync, writeFileSync } from "node:fs";

const file = (path) => new URL(`../n8n/${path}`, import.meta.url);
const block = ["rubric", "facts", "ask"].map((name) => readFileSync(file(`scoring/${name}.js`), "utf8").trim()).join("\n\n");
const marked = /(\/\/ ==== scoring: start[^\n]*\n)[\s\S]*?(\/\/ ==== scoring: end ====)/;
let stale = false;
for (const name of ["job-search-workflow-coolify.json", "job-search-read-cv-workflow.json"]) {
  const before = readFileSync(file(name), "utf8");
  const workflow = JSON.parse(before);
  for (const { parameters } of workflow.nodes) {
    if (parameters?.jsCode) parameters.jsCode = parameters.jsCode.replace(marked, (_, start, end) => `${start}${block}\n${end}`);
  }
  const after = JSON.stringify(workflow, null, 2) + (before.endsWith("\n") ? "\n" : "");
  if (after === before) continue;
  stale = true;
  if (!process.argv.includes("--check")) writeFileSync(file(name), after);
  console.log(`${name}: ${process.argv.includes("--check") ? "out of date" : "updated"}`);
}
if (stale && process.argv.includes("--check")) process.exit(1);
