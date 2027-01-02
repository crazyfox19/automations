// ---- Checking quotes and scoring. From n8n/scoring/ in the website's repository; `npm run scoring:build` puts it here. ----
// The AI model only points at facts and quotes them. Everything below is decided by code.

// A text's letters and numbers without case, accents, spacing or punctuation, and where its words start and end
// (the same rule as src/lib/quoted.ts). "+" and "#" right after a letter stay, so C, C++ and C# differ.
function squash(text) {
  const words = String(text || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .match(/[\p{L}\p{N}]+(?:[+#]+(?![\p{L}\p{N}]))?/gu) || [];
  const starts = {}, ends = {};
  let all = '';
  words.forEach(function (w) { starts[all.length] = true; all += w; ends[all.length] = true; });
  return { all: all, starts: starts, ends: ends };
}
function inSquashed(text, wanted) {
  if (!wanted) return false;
  for (let at = text.all.indexOf(wanted); at !== -1; at = text.all.indexOf(wanted, at + 1)) {
    if (text.starts[at] && text.ends[at + wanted.length]) return true;
  }
  return false;
}
function quotedIn(quote, text) { return inSquashed(typeof text === 'string' ? squash(text) : text, squash(quote).all); }

// Names for the same thing. The first one is the one shown.
const SAME_SKILL = [
  ['JavaScript', 'JS', 'ECMAScript', 'ES6'], ['TypeScript', 'TS'], ['Node.js', 'Node', 'NodeJS'], ['React', 'React.js', 'ReactJS'], ['Next.js', 'NextJS'],
  ['Vue', 'Vue.js', 'VueJS'], ['Angular', 'AngularJS'], ['Express', 'Express.js', 'ExpressJS'], ['NestJS', 'Nest.js'], ['HTML', 'HTML5'], ['CSS', 'CSS3'],
  ['Tailwind CSS', 'Tailwind', 'TailwindCSS'], ['Sass', 'SCSS'], ['PostgreSQL', 'Postgres'], ['MongoDB', 'Mongo'], ['SQL Server', 'MSSQL', 'MS SQL', 'Microsoft SQL Server'],
  ['REST APIs', 'REST API', 'RESTful API', 'RESTful APIs', 'RESTful', 'REST services', 'RESTful services', 'RESTful web services', 'REST'],
  ['AWS', 'Amazon Web Services'], ['Google Cloud', 'GCP', 'Google Cloud Platform'], ['Azure', 'Microsoft Azure'], ['Kubernetes', 'K8s'],
  ['CI/CD', 'continuous integration', 'CI/CD pipelines', 'CI/CD pipeline', 'continuous delivery', 'continuous deployment'], ['Go', 'Golang'], ['C#', 'CSharp'], ['C++', 'CPP'],
  ['.NET', 'dotnet', '.NET Core', 'ASP.NET'], ['Ruby on Rails', 'Rails', 'RoR'], ['Git', 'GitHub', 'GitLab', 'Git version control'], ['Excel', 'Microsoft Excel', 'MS Excel', 'Advanced Excel'],
  ['Word', 'Microsoft Word', 'MS Word'], ['PowerPoint', 'Microsoft PowerPoint', 'MS PowerPoint'], ['Microsoft Office', 'MS Office', 'Office 365', 'Microsoft 365'],
  ['Power BI', 'PowerBI', 'Microsoft Power BI'], ['Google Analytics', 'GA4'], ['machine learning', 'ML'], ['natural language processing', 'NLP'], ['large language models', 'LLMs', 'LLM'],
  ['accessibility', 'a11y', 'WCAG', 'web accessibility'], ['React Testing Library', 'Testing Library'], ['Infrastructure as Code', 'IaC'], ['SEO', 'search engine optimization', 'search engine optimisation'],
  ['CRM', 'CRM software', 'customer relationship management'], ['UI/UX', 'UX/UI', 'UI UX design'], ['A/B testing', 'AB testing', 'split testing'], ['QuickBooks', 'QuickBooks Online'],
  ['German', 'Deutsch'], ['French', 'Français'], ['Spanish', 'Español'], ['Portuguese', 'Português'], ['Italian', 'Italiano'], ['Dutch', 'Nederlands']
];
// Fields of work, written without capitals. Other lowercase phrases ("trading data", "daily operations") are tasks or
// topics: the model lists them one time and not the next, so they are not counted as skills.
const FIELDS = ['accounting', 'accounts payable', 'accounts receivable', 'agile', 'animation', 'audio editing', 'auditing', 'automated testing|test automation', 'bookkeeping', 'budgeting', 'business analysis',
  'call center|call centre|contact center|contact centre', 'cold calling', 'community management', 'compliance', 'computer vision', 'content marketing', 'content strategy', 'content writing', 'copyediting|copy editing', 'copywriting',
  'customer service', 'customer success', 'customer support', 'cybersecurity|cyber security', 'data analysis|data analytics', 'data annotation|data labeling|data labelling', 'data engineering', 'data entry', 'data modeling|data modelling',
  'data science', 'data visualization|data visualisation', 'data warehousing', 'deep learning', 'digital marketing', 'e-commerce|ecommerce', 'email marketing', 'financial analysis', 'financial modeling|financial modelling', 'forecasting',
  'fundraising', 'grant writing', 'graphic design', 'illustration', 'incident response', 'instructional design', 'inventory management', 'journalism', 'lead generation', 'legal research', 'logistics', 'market research', 'media buying',
  'medical billing', 'medical coding', 'medical terminology', 'microservices', 'motion graphics|motion design', 'network security', 'onboarding', 'paid social', 'payroll', 'penetration testing', 'performance marketing', 'photo editing', 'procurement',
  'product design', 'product management', 'product marketing', 'project management', 'prompt engineering', 'proofreading', 'prototyping', 'public relations', 'public speaking', 'quality assurance', 'reconciliation', 'recruiting|recruitment', 'regression testing',
  'reinforcement learning', 'responsive design|responsive web design', 'risk management', 'sales', 'social media|social media management', 'sourcing', 'state management', 'statistics', 'stakeholder management', 'supply chain|supply chain management', 'system design|systems design',
  'taxation', 'teaching', 'technical support|tech support', 'technical writing', 'transcription', 'translation', 'troubleshooting', 'typography', 'underwriting', 'unit testing|unit tests', 'usability testing', 'user research|ux research', 'version control',
  'video editing', 'web design', 'web development', 'wireframing'];
const FIELD_GROUPS = FIELDS.map(function (f) { return f.split('|'); });
const SKILL_GROUP = {};
SAME_SKILL.concat(FIELD_GROUPS).forEach(function (g) { g.forEach(function (n) { SKILL_GROUP[squash(n).all] = g; }); });
// Words around a skill's name that say nothing about which skill it is.
const AROUND = /^(?:(?:strong|solid|good|fluent|native|written|spoken|expert|excellent|proven|deep|advanced|basic|professional|hands-on|working|modern|experience|knowledge|proficiency|proficient|expertise|understanding|familiarity|skills?|command)\s+(?:(?:with|in|of|using)\s+)?)+|\s+(?:experience|skills?|knowledge|proficiency|expertise|development|programming|framework|language|fundamentals|certification)$/gi;
function skillName(raw) {
  let s = String(raw || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-•*.,;:]+(?!net\b)|[\s,;:.]+$/gi, '').trim();
  if (/^net$/i.test(s) && /\.net/i.test(raw)) s = '.NET';
  for (let i = 0; i < 3; i++) { const t = s.replace(AROUND, '').trim(); if (!t || t === s) break; s = t; }
  return s;
}
function groupOf(name) { return SKILL_GROUP[squash(name).all]; }
function shownName(name) { const g = groupOf(name); return g ? g[0] : name; }
function skillId(name) { const g = groupOf(name); const k = squash(g ? g[0] : name).all; return k.length > 4 ? k.replace(/s$/, '') : k; }

// Skills whose names are also everyday words count only when written as a name: "Go", never "go".
const EVERYDAY = { go: 1, rest: 1, excel: 1, swift: 1, rust: 1, spark: 1, word: 1, access: 1, express: 1, chef: 1, ruby: 1, flask: 1, less: 1, r: 1, c: 1, rails: 1, outlook: 1, teams: 1, notion: 1, slack: 1, zoom: 1, sketch: 1, unity: 1, dart: 1 };
// What is written before a skill when the person does not have it (yet).
const NOT_YET = /(?:^|[^\p{L}])(?:no|not|never|without|lack(?:s|ing)?|learn|(?<!machine |deep |reinforcement )learning|studying|interested in|interest in|(?:want|hope|plan|aim|eager|keen|willing|ready|like)(?:s|ing)? to|new to|exploring|beginner in)(?:\s+[^\s,;]+){0,5}\s*$/iu;
// The places a name is written in a text, as the clauses around it: [before, line].
function mentions(name, text) {
  const out = [];
  const parts = String(name).normalize('NFKD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+[+#]*/gu) || [];
  if (!parts.length) return out;
  const strict = parts.length === 1 && EVERYDAY[parts[0].toLowerCase()];
  const esc = parts.map(function (p) { return p.replace(/[+#]/g, '\\$&'); });
  let last = esc[esc.length - 1];
  if (!strict && /[a-z]{3}$/i.test(last)) last = last.replace(/s$/i, '') + '(?:s|es)?';
  const re = new RegExp('(?<![\\p{L}\\p{N}])' + (strict ? '(?:' + esc[0] + '|' + esc[0].toUpperCase() + ')' : esc.slice(0, -1).concat(last).join('[\\s\\p{P}]*')) + '(?![\\p{L}\\p{N}+#])', strict ? 'gu' : 'giu');
  String(text).normalize('NFKD').replace(/\p{M}/gu, '').split(/\n|[.!?;](?=\s|$)/).forEach(function (line) {
    let m; re.lastIndex = 0;
    while ((m = re.exec(line))) out.push([line.slice(0, m.index), line]);
  });
  return out;
}
// Whether a text names this skill, under any of its names, as something the person has.
function shows(name, text) {
  return (groupOf(name) || [name]).some(function (n) {
    return mentions(n, text).some(function (m) { return !NOT_YET.test(m[0]); });
  });
}
function names(name, text) { return (groupOf(name) || [name]).some(function (n) { return mentions(n, text).length > 0; }); }

// Traits and general asks are not skills a CV can show or lack.
const NOT_A_SKILL = /communicat|team ?(?:work|player)|collaborat|problem[- ]solv|attention to detail|self[- ](?:motivat|start|driven)|proactiv|time management|organi[sz]ation(?:al)?$|interpersonal|adaptab|flexib|work ethic|passion|curio|creativ|critical thinking|analytical|ownership|independen|years?|\bdegree\b|bachelor|master'?s|diploma|remote|internet|laptop|computer$|time ?zone|work(?:ing)? (?:permit|hours)|right to work|authori[sz]|seniority|motivation|reliab|leadership$|mentor|^(?:building|writing|hiring|managing|leading|working|publishing|designing|developing|creating|using|shipping)\b.|^(?:web|mobile|software) ?(?:apps?|applications?|sites?|products?)$|^(?:tests?|testing|design|code|coding|software|web|stack|our stack|engineering|(?:front|back)[- ]?end|full[- ]?stack|customer[- ]facing|ui|ux)$/i;

// One entry of the model, as single skills: "HTML and CSS", "Java or Kotlin". "research and development" stays one.
// Whether the ad asks for all of them or any one is read from the ad itself (eitherOr).
const ONE_NAME = /^(?:ci\/cd|ui\/ux|ux\/ui|a\/b|tcp\/ip|pl\/sql)/i;
function separate(skill) {
  const parts = skill.split(ONE_NAME.test(skill.trim()) ? /\s*(?:,|\bor\b)\s*/i : /\s*(?:,|\/|&|\+(?=\s)|\band\b|\bor\b|\bund\b|\boder\b)\s*/i).map(skillName).filter(Boolean);
  return parts.length > 1 && parts.every(function (p) { return groupOf(p) || /^[A-Z.]/.test(p); }) ? parts : [skillName(skill)];
}
// The lines of an ad that are not about extras ("Nice to have", "Bonus: Rust"), so what is only an extra is never a must-have.
const EXTRA = /nice[- ]to[- ]have|good to have|great to have|bonus|\b(?:is|are|as|a|big|huge) plus\b|^\W*plus(?:es)?\b|preferred|preferabl|desirable|ideally|optional|not required|von vorteil|wünschenswert|un plus|deseable|valorable|idealerweise|vorteil/i;
function requiredLines(ad) {
  let extra = false;
  const out = [];
  String(ad).split(/\n/).forEach(function (line) {
    const t = line.trim();
    if (!t) return;
    if (t.length > 200) { // some boards send the whole ad as one line
      extra = false;
      t.split(/(?<=[.!?])\s+|\s[•·*–-]\s/).forEach(function (part) {
        const m = EXTRA.exec(part);
        if (!m) out.push(part);
        else if (part.length > 200) out.push(part.slice(0, Math.max(0, m.index - 60)), part.slice(m.index + 150));
      });
      return;
    }
    const item = /^[-•*·–]/.test(t);
    const heading = !item && t.length < 60 && !/[.!?]$/.test(t);
    if (EXTRA.test(t)) {
      if (heading && /^[^:]*:?$/.test(t)) extra = true;
      else out.push(t.split(/(?<=[.!?])\s+/).filter(function (s) { return !EXTRA.test(s); }).join(' '));
      return;
    }
    if (!item) extra = false;
    if (!extra) out.push(t);
  });
  return out.join('\n');
}
const ENGLISH = /\b(the|and|with|for|from|to|in|of)\b/gi;

// One answer out of several to the same question: only the skills, level and place limit that most of them gave.
function agreed(answers, hasCv) {
  const usable = answers.filter(function (a) { return a && (!hasCv || Array.isArray(a.skills)); });
  if (!usable.length) return null;
  const most = Math.floor(usable.length / 2) + 1, count = {}, first = {}, order = [];
  usable.forEach(function (a) {
    const here = {};
    (a.skills || []).forEach(function (e) {
      if (!e || typeof e.skill !== 'string') return;
      separate(e.skill).forEach(function (one) {
        const id = skillId(one);
        if (!id || here[id]) return;
        here[id] = true;
        if (!first[id]) { first[id] = []; order.push(id); }
        first[id].push({ skill: one, ad: e.ad, cv: e.cv });
        count[id] = (count[id] || 0) + 1;
      });
    });
  });
  function common(key) {
    const n = {};
    usable.forEach(function (a) { const v = typeof a[key] === 'string' ? a[key] : ''; n[v] = (n[v] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); })[0];
  }
  const closed = usable.filter(function (a) { return a.place === 'closed'; });
  return {
    skills: order.filter(function (id) { return count[id] >= most; }).map(function (id) {
      const said = first[id], quotes = said.filter(function (e) { return typeof e.cv === 'string' && !/^\s*not found/i.test(e.cv); });
      return { skill: said[0].skill, ad: said[0].ad, cv: quotes.length >= most ? quotes[0].cv : 'not found' };
    }),
    level: common('level'),
    place: closed.length >= most ? 'closed' : 'open', placeQuote: closed.length >= most ? closed[0].placeQuote : ''
  };
}

// The must-have skills that are really in the ad, each marked shown, related or missing in the CV.
function checkSkills(list, ad, cv, body) {
  const adText = squash(ad), cvText = squash(cv), required = requiredLines(ad), found = [];
  const englishCv = (String(cv).match(ENGLISH) || []).length >= 8;
  (Array.isArray(list) ? list : []).forEach(function (e) {
    if (!e || typeof e.skill !== 'string' || typeof e.ad !== 'string') return;
    // A quote that runs over several lines ("Required skills / - React") counts for the lines that are in the ad.
    const quote = quotedIn(e.ad, adText) ? e.ad : e.ad.split(/\n/).filter(function (l) { return quotedIn(l, adText); }).join('\n');
    if (!quote) return;
    separate(e.skill).forEach(function (one) {
      // Named in the quote, or else word for word on a line that asks for something (right skill, wrong line quoted).
      const n = inWords(one, quote) || (names(one, required) ? one : '');
      // A CV written in English already shows English.
      if (!n || n.length > 40 || NOT_A_SKILL.test(n) || (englishCv && /^(?:english|englisch|anglais|inglés)\b/i.test(n)) || !(groupOf(n) || /[A-Z\d]/.test(n)) || !names(n, required)) return;
      found.push({ options: [n], cv: typeof e.cv === 'string' && !/^\s*not found/i.test(e.cv) && quotedIn(e.cv, cvText) ? e.cv : '' });
    });
  });
  // "Litmus or Email on Acid" is one ask, also when the model lists the two apart.
  for (let i = 0; i < found.length; i++) for (let k = found.length - 1; k > i; k--) {
    const a = found[i].options, b = found[k].options;
    const same = a.some(function (n) { return b.some(function (m) { return skillId(n) === skillId(m); }); });
    if (!same && !a.some(function (n) { return eitherOr(n, b[0], body); })) continue;
    b.forEach(function (m) { if (!a.some(function (n) { return skillId(n) === skillId(m); })) a.push(m); });
    found[i].cv = found[i].cv || found[k].cv;
    found.splice(k, 1);
  }
  return found.map(function (s) {
    const has = s.options.filter(function (n) { return shows(n, cv); });
    // Related: the CV names part of it ("Figma" for "Figma handoff"), or, for a field of work, has a real quote in other
    // words. Never for a tool: a similar one is not the same one.
    const near = s.options.some(function (n) {
      const w = n.split(/\s+/);
      return (w.length > 1 && w.some(function (x) { return (groupOf(x) || /^[A-Z]/.test(x)) && x.length > 2 && shows(x, cv); })) ||
        (/^[a-z]/.test(shownName(n)) && s.cv.trim().split(/\s+/).length >= 2);
    });
    return { name: has.length ? shownName(has[0]) : s.options.map(shownName).join(' or '), state: has.length ? 'shown' : near ? 'related' : 'missing' };
  });
}
// The skill as the quote names it: "npm packages" is "npm" in "publishing packages to npm". Empty when it isn't there.
function inWords(name, quote) {
  const w = name.split(' ');
  for (let size = w.length; size > 0; size--) for (let at = 0; at + size <= w.length; at++) {
    const part = w.slice(at, at + size).join(' ');
    if (size < w.length && !groupOf(part) && !/^[A-Z]|[A-Z.\d]/.test(part) && part.toLowerCase() !== 'npm') continue;
    if (names(part, quote)) return part;
  }
  return '';
}
// Whether the ad accepts either one: "A or B", "A, C or B", "A/B".
function eitherOr(a, b, text) {
  const t = text.toLowerCase(), x = a.toLowerCase(), y = b.toLowerCase(), i = t.indexOf(x), k = t.indexOf(y);
  if (i === -1 || k === -1 || i === k) return false;
  const between = i < k ? t.slice(i + x.length, k) : t.slice(k + y.length, i);
  // Between them only a slash, or other short names and then "or".
  return /^\s*\/\s*$/.test(between) || (/^(?:\s*,\s*[^\s,;.\n]+(?:[ .][^\s,;.\n]+){0,2}){0,3}\s*,?\s+(?:or|oder)\s+$/.test(between) && !/\b(?:with|and|und|in|of|experience|knowledge)\b/.test(between));
}

const LEVEL_NAMES = ['intern', 'entry', 'mid', 'senior', 'lead'];
// The level a quote names, or the one its years of work stand for (the same steps as in Read CV).
function levelInQuote(quote) {
  const t = ' ' + String(quote || '').toLowerCase() + ' ';
  if (/\b(intern|internship|trainee)\b/.test(t)) return 'intern';
  if (/\b(junior|entry[- ]level|graduate)\b/.test(t)) return 'entry';
  if (/\b(mid[- ]?level|intermediate)\b/.test(t)) return 'mid';
  if (/\b(principal|head of|director)\b/.test(t)) return 'lead';
  if (/\bsenior\b/.test(t)) return 'senior';
  const m = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)/.exec(t);
  return m ? levelForYears(Number(m[1])) : '';
}
function levelForYears(y) { return y < 2 ? 'entry' : y < 5 ? 'mid' : y < 10 ? 'senior' : 'lead'; }

function listed(items, last) { return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + last + ' ' + items[items.length - 1]; }
function sentence(s) { return s.charAt(0).toUpperCase() + s.slice(1) + '.'; }

// facts: { hasCv, skills: [{name, state}], adLevels: [..], cvLevel, title, place (as in RUBRIC), placeText, titleText }
function scoreFacts(f) {
  const R = RUBRIC;
  if (!f.hasCv) {
    let s = R.withoutCv.title * R.title[f.title] + R.withoutCv.place * R.place[f.place];
    if (f.place === 'closed') s = Math.min(s, R.caps.closedPlace);
    return { score: Math.round(s), reason: sentence('the title matches ' + f.titleText + '; ' + f.placeText) };
  }
  const W = R.withCv;
  const got = f.skills.reduce(function (n, s) { return n + R.skill[s.state]; }, 0);
  const spare = Math.max(0, R.fewSkills.upTo - f.skills.length);
  const share = (got + spare * R.fewSkills.each) / (f.skills.length + spare);
  const mine = LEVEL_NAMES.indexOf(f.cvLevel || '');
  const asked = (f.adLevels || []).map(function (l) { return LEVEL_NAMES.indexOf(l); }).filter(function (i) { return i !== -1; });
  const gap = mine === -1 || !asked.length ? null : Math.min.apply(null, asked.map(function (i) { return Math.abs(i - mine); }));
  const level = gap === null ? 'notStated' : gap === 0 ? 'same' : gap === 1 ? 'oneAway' : 'further';
  let score = W.skills * share + W.level * R.level[level] + W.title * R.title[f.title] + W.place * R.place[f.place];
  if (level === 'further') score = Math.min(score, R.caps.levelFurther);
  if (f.place === 'closed') score = Math.min(score, R.caps.closedPlace);

  const has = f.skills.filter(function (s) { return s.state === 'shown'; }).map(function (s) { return s.name; });
  const no = f.skills.filter(function (s) { return s.state === 'missing'; }).map(function (s) { return s.name; });
  const parts = [];
  if (f.place === 'closed') parts.push(f.placeText);
  if (has.length) parts.push('has ' + listed(has.slice(0, 3), 'and') + (has.length > 3 ? ' (' + has.length + ' of ' + f.skills.length + ' must-haves)' : ''));
  if (no.length) parts.push('no ' + listed(no.slice(0, 2), 'or'));
  if (!f.skills.length) parts.push('the ad names no must-have skills');
  else if (!has.length && !no.length) parts.push('the CV shows related work');
  if (gap) parts.push('asks for ' + LEVEL_NAMES[asked.slice().sort(function (a, b) { return Math.abs(a - mine) - Math.abs(b - mine); })[0]] + ' level');
  return { score: Math.round(score), reason: sentence(parts.join('; ')) };
}

function replyText(r) {
  const choice = r && Array.isArray(r.choices) ? r.choices[0] : null;
  return choice && choice.message ? String(choice.message.content || '') : '';
}
function readJson(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  try { const p = JSON.parse(m ? m[0] : ''); return p && typeof p === 'object' ? p : null; } catch (e) { return null; }
}

// ---- Read CV: what the CV shows about the person. Each fact stands on a quote that is really in the CV. ----
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const NOW_WORDS = /present|now|current|today|to date|ongoing|heute|aktuell|aujourd|présent|actual|presente|atual/i;
// "March 2024 to present", "03/2021 - 12/2022", "2019-2021" as [first month, last month], counted in months. Null when unclear.
function monthsIn(dates, now) {
  const t = String(dates || ''), points = [];
  const re = /(?:(\p{L}{3,})\.?,?\s+|(\d{1,2})[\/.])?((?:19|20)\d{2})(?:-(0[1-9]|1[0-2])(?!\d))?/gu;
  let m;
  while ((m = re.exec(t))) {
    const month = MONTHS[String(m[1] || '').slice(0, 3).toLowerCase()] || Number(m[2] || m[4]) || 0;
    points.push(Number(m[3]) * 12 + (month >= 1 && month <= 12 ? month : 6));
  }
  const today = now.getUTCFullYear() * 12 + now.getUTCMonth() + 1;
  if (points.length === 1 && NOW_WORDS.test(t)) points.push(today);
  if (points.length !== 2 || points[1] < points[0] || points[0] > today) return null;
  return [points[0], Math.min(points[1], today)];
}
// Titles that name a skill need that skill in the CV.
const TITLE_NEEDS = { 'Python Developer': ['Python'], 'Java Developer': ['Java'], 'JavaScript / Node.js Developer': ['JavaScript', 'Node.js', 'TypeScript'], 'PHP / Laravel Developer': ['PHP', 'Laravel'],
  '.NET / C# Developer': ['.NET', 'C#'], 'Ruby on Rails Developer': ['Ruby on Rails', 'Ruby'], 'Go Developer': ['Go'], 'iOS Developer': ['iOS', 'Swift'], 'Android Developer': ['Android', 'Kotlin'],
  'Flutter / React Native Developer': ['Flutter', 'React Native'], 'WordPress Developer': ['WordPress'], 'Shopify Developer': ['Shopify'], 'Salesforce Developer': ['Salesforce'],
  'Blockchain / Web3 Developer': ['blockchain', 'Web3', 'Solidity'], 'Machine Learning Engineer': ['machine learning', 'deep learning', 'PyTorch', 'TensorFlow'], 'SEO Specialist': ['SEO'] };
// p: the model's answer { jobs: [{title, dates}], years, student, country, roles: [{role, cv}] }.
function checkProfile(p, cv, now) {
  const text = squash(cv);
  function real(q) { return typeof q === 'string' && q.trim() !== '' && quotedIn(q, text) ? q : ''; }
  const jobs = (Array.isArray(p.jobs) ? p.jobs : []).map(function (j) { return { title: real(j && j.title), span: real(j && j.dates) ? monthsIn(j.dates, now) : null }; })
    .filter(function (j) { return j.title && j.span; }).sort(function (a, b) { return a.span[0] - b.span[0]; });
  // Months of work, with overlapping jobs counted once.
  let months = 0, until = 0;
  jobs.forEach(function (j) { const from = Math.max(j.span[0], until); if (j.span[1] > from) months += j.span[1] - from; until = Math.max(until, j.span[1]); });
  const said = /(\d{1,2})\s*\+?\s*(?:years?|yrs?|jahre|ans|años|anos)/i.exec(real(p.years));
  const years = jobs.length ? Math.floor((months + 1) / 12) : said ? Number(said[1]) : real(p.student) ? 0 : null;
  const last = jobs.slice().sort(function (a, b) { return b.span[1] - a.span[1] || b.span[0] - a.span[0]; })[0];
  const byTitle = last ? levelFromTitle(last.title) : 'any';
  let level = years === null ? null : levelForYears(years);
  if ((byTitle === 'senior' || byTitle === 'lead') && LEVEL_NAMES.indexOf(byTitle) > LEVEL_NAMES.indexOf(level || 'entry')) level = byTitle;
  const roles = [];
  (Array.isArray(p.roles) ? p.roles : []).forEach(function (r) {
    const t = r && TITLE_BY_LABEL[String(r.role).trim().toLowerCase()];
    if (!t || roles.indexOf(t.label) !== -1 || roles.length >= 3 || !real(r.cv)) return;
    if (TITLE_NEEDS[t.label] && !TITLE_NEEDS[t.label].some(function (n) { return shows(n, cv); })) return;
    roles.push(t.label);
  });
  const country = String(p.country || '').trim().toUpperCase();
  return { level: level, years: years, country: COUNTRIES[country] ? country : null, roles: roles };
}
// ---- end of checking and scoring ----
