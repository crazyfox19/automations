// Scores the 20 made-up ads again and again with the real model and no reuse, in shuffled groups, and says how much moves.
// node --env-file=.env n8n/scoring/test/run.mjs [rounds]      Needs OPENROUTER_API_KEY. Uses only the made-up CV and ads.
import { readFileSync, writeFileSync } from "node:fs";
import https from "node:https";
const at = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(at(p), "utf8");
const workflow = JSON.parse(read("../../job-search-workflow-coolify.json"));
const helpers = workflow.nodes.find((n) => n.name === "Plan Search").parameters.jsCode.split("// ---- end of shared helpers ----")[0];
const lib = new Function(`${helpers}\n${read("../rubric.js")}\n${read("../facts.js")}\n${read("../ask.js")}\nreturn { askBody, judge, agreed, readJson, replyText, mentions, groupOf, checkSkills, jobText, squash, quotedIn, RUBRIC };`)();
const ads = JSON.parse(readFileSync(process.env.ADS ?? at("./ads.json"), "utf8"));
const cv = read("./cv.txt");
const people = {
  first: { cv, level: "mid", country: "NG", titles: ["Frontend Developer"], places: [], placeCodes: [], remoteOnly: false },
  // The same CV with other titles and places: what moved the reported job from 82 to 58.
  other: { cv, level: "mid", country: "NG", titles: ["Web Developer", "Software Engineer", "Frontend Developer"], places: ["Lagos, Nigeria"], placeCodes: ["NG"], remoteOnly: false },
};
const rounds = Number(process.argv[2] ?? 5);
const agent = new https.Agent({ keepAlive: true, maxSockets: 45 });
let cost = 0; const times = [];
async function ask(job, person) {
  const t = Date.now();
  // Not fetch: it sends everything over one connection, and the answers then wait for each other.
  const data = await new Promise((ok, fail) => {
    const req = https.request("https://openrouter.ai/api/v1/chat/completions", { method: "POST", agent, timeout: 40_000, headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" } }, (res) => {
      let text = ""; res.setEncoding("utf8"); res.on("data", (d) => (text += d)); res.on("end", () => { try { ok(JSON.parse(text)); } catch (e) { fail(e); } });
    });
    req.on("timeout", () => req.destroy(new Error("no answer in 30 s"))); req.on("error", fail);
    req.end(JSON.stringify(lib.askBody(job, person)));
  });
  cost += data.usage?.cost ?? 0; times.push(Date.now() - t);
  return lib.readJson(lib.replyText(data));
}
const log = [];
// Every round of every ad in one shuffled queue, 15 jobs at a time.
const runs = Array.from({ length: rounds }, () => ({}));
const other = {};
const queue = [...runs.map((into) => [into, people.first]), [other, people.other]]
  .flatMap(([into, person]) => ads.map((job) => ({ into, person, job, order: Math.random() })))
  .sort((a, b) => a.order - b.order);
await Promise.all(Array.from({ length: 15 }, async () => {
  for (let next = queue.pop(); next; next = queue.pop()) {
    const answers = await Promise.all(Array.from({ length: lib.RUBRIC.ANSWERS }, () => ask(next.job, next.person).catch((error) => (console.error(error.message), null))));
    const answer = lib.agreed(answers, true);
    next.into[next.job.id] = lib.judge(answer, next.job, next.person);
    log.push({ id: next.job.id, other: next.into === other, answer, result: next.into[next.job.id] });
  }
}));
writeFileSync(process.env.LOG ?? "/dev/null", JSON.stringify(log));
let worst = 0, unread = 0, invented = 0, worstOther = 0;
for (const job of ads) {
  const all = runs.map((r) => r[job.id]);
  unread += all.filter((r) => !r).length;
  const scores = all.filter(Boolean).map((r) => r.score);
  const spread = Math.max(...scores) - Math.min(...scores);
  worst = Math.max(worst, spread);
  for (const r of [...all, other[job.id]].filter(Boolean)) {
    const has = r.reason.match(/(?:^|; )has (.*?)(?: \(\d+ of \d+ must-haves\))?(?=;|\.$)/i)?.[1];
    for (const name of has ? has.split(/, | and /) : []) {
      if (!(lib.groupOf(name) ?? [name]).some((n) => cv.toLowerCase().includes(n.toLowerCase()))) { invented++; console.log("NOT IN CV:", name, "|", r.reason); }
    }
  }
  const moved = Math.max(...scores.map((s) => Math.abs(s - (other[job.id]?.score ?? 0))));
  worstOther = Math.max(worstOther, moved);
  console.log(`${job.id.padEnd(4)}${job.title.slice(0, 34).padEnd(36)}${scores.join(" ").padEnd(rounds * 3 + 2)}±${spread}  other search ${other[job.id]?.score}  ${all.find(Boolean)?.reason}`);
}
times.sort((a, b) => a - b);
console.log(`\nlargest move in ${rounds} rounds: ${worst} points (limit 3) · with other titles and places: ${worstOther} · unusable answers: ${unread} · skills named that the CV lacks: ${invented}`);
console.log(`${times.length} questions, $${cost.toFixed(4)}, middle ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`);
process.exitCode = worst > 3 || invented || unread ? 1 : 0;
