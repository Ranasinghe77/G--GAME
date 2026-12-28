// Checks stories: format, size, structure, content rules, and plays every route with bots.
//   node tools/validate.ts content/stories/c02/r01-some-story     one story, full report
//   node tools/validate.ts --all [--quiet]                        every story
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Run } from '../src/engine/runtime.ts';
import { compileExpr } from '../src/engine/expr.ts';
import { METERS, type Op, type Story, type Theme } from '../src/engine/types.ts';
import {
  CATEGORIES, countWords, describeDir, findStories, loadStory, opText, plain, rng, ROOT, storyWords, themeOf, walk, wordsBelow,
  type Found,
} from './lib.ts';

export const LIMITS = {
  words: 10000, playWords: 3000, chaptersMin: 5, chaptersMax: 10, choices: 25, endings: 6, cast: 4, twists: 2,
  routes: 3, routeWords: 1500, routeChoices: 4, chat: 25, talk: 40, variants: 5, callbacks: 4,
};

export const EXPLICIT = /\b(nipples?|breasts|cock|cocks|dick|pussy|clit|clitoris|penis|vagina|genitals?|orgasms?|orgasmic|erections?|cum|cumming|ejaculat\w*|masturbat\w*|blowjob|handjob|fuck(?:ed|ing)? (?:me|you|her|him)|moans?|moaning|moaned|crotch|groin|areola|topless|nude|nudes|nudity|panties|lingerie|thong)\b/i;
export const VIOLENCE = /\b(rape[ds]?|rapist|raping|molest\w*|groped?|groping)\b/i;
export const MINORS = /\b(child|children|kid|kids|teen|teens|teenage|teenager|teenagers|schoolgirls?|schoolboys?|underage|toddler|infant|high school|little girl|little boy|young girl|young boy)\b/i;

/** words of exposure and pressure, counted per 1000 words */
export const PRESSURE = /\b(star(?:e|es|ed|ing)|gaz(?:e|es|ed|ing)|laugh\w*|giggl\w*|whistl\w*|jeer\w*|blush\w*|humiliat\w*|asham\w*|shame\w*|embarrass\w*|bare|barefoot|strap\w*|hem|zip\w*|hook|hooks|thighs?|knees?|kneel\w*|knelt|shoulders?|skin|expos\w*|everyone|everybody|crowd|audience|watch\w*|spotlight|obey\w*|obedien\w*|orders?|ordered|beg|begs|begged|begging|please|sorry|apolog\w*|trembl\w*|shak(?:e|es|ing)|judg\w*|points?|pointed|pointing|priced?|bid|bids|bidding|sold|verdict|burn\w*|scarlet|goosebumps|gooseflesh|undress\w*|unbutton\w*|unhook\w*|cling\w*|clung|wet|soaked|slip\w*|naked\w*|on display|look at (?:you|her|me)|looking at (?:you|her)|looks at you|looked at you)\b/gi;

/** phrase -> how often one story may use it */
const TIRED: [RegExp, number, string][] = [
  [/breath (?:that )?you (?:didn't|did not|hadn't) (?:know|realise|realize)/gi, 0, "a breath you didn't know you were holding"],
  [/shivers? (?:down|up|runs)/gi, 1, 'shiver down your spine'],
  [/\belectric(?:ity)?\b/gi, 2, 'electric'],
  [/\bsmirk(?:s|ed|ing)?\b/gi, 4, 'smirk'],
  [/the air between you/gi, 1, 'the air between you'],
  [/something (?:in \w+ \w+ )?(?:shifts|flickers|changes) (?:in|behind|across)/gi, 2, 'something shifts in his...'],
  [/\b(?:heart|pulse) (?:is )?(?:hammer|pound|rac|quicken|skip|thud)\w*/gi, 3, 'heart hammers / pulse races'],
  [/testament to/gi, 0, 'testament to'],
  [/tapestry of/gi, 0, 'tapestry of'],
  [/cat and mouse/gi, 0, 'cat and mouse'],
  [/little did (?:you|she|he)/gi, 0, 'little did you know'],
  [/(?:isn't|is not|not) a question/gi, 1, "it isn't a question"],
  [/\bfor the first time (?:all|that) (?:night|evening)/gi, 1, 'for the first time all night'],
  [/\bhangs? in the air/gi, 1, 'hangs in the air'],
  [/\btime (?:seems to )?(?:slows?|stops?|stands still)/gi, 1, 'time slows'],
  [/\bthe silence (?:stretches|between)/gi, 2, 'the silence stretches'],
  [/\bchuckle[sd]?\b/gi, 2, 'chuckle'],
  [/\blet(?:s|ting)? out a breath/gi, 1, 'lets out a breath'],
  [/\bfull of secrets\b/gi, 1, 'full of secrets'],
  [/\bplaying with fire\b/gi, 1, 'playing with fire'],
  [/\bchampagne\b/gi, 8, 'champagne'],
  [/\bvelvet\b/gi, 6, 'velvet'],
];

const LEX: Record<Theme, RegExp> = {
  exhibitionism: /\b(watch\w*|seen|sees|see you|eyes|gaze\w*|star(?:e|es|ed|ing)|look(?:s|ed|ing)?|visible|window\w*|curtain\w*|audience|crowd|spotlight\w*|light\w*|lit|camera\w*|lens|photograph\w*|photo\w*|dress\w*|gown|mask\w*|stage|perform\w*|danc\w*|pose\w*|posing|public|notic\w*|display\w*|expos\w*|bare|mirror\w*|glass|reveal\w*|show\w*|portrait|sitter|model\w*|follower\w*|viewer\w*|stream\w*|undress\w*|silhouette\w*|applau\w*|balcon\w*|swim\w*|zip\w*|strap\w*|shoulder\w*|veil\w*|paint\w*)\b/gi,
  dares: /\b(dar(?:e|es|ed|ing)|bet|bets|wager\w*|challeng\w*|forfeit\w*|rules?|game|games|play(?:s|ed|er|ers|ing)?|win|wins|won|winn\w*|lose|loses|losing|lost|loser|double|stake\w*|clock|seconds?|minutes?|deadline|task\w*|truth|refus\w*|risk\w*|caught|catch|card|cards|dice|chip|chips|odds|luck\w*|score\w*|round|rounds|turn|turns|prove\w*|brave|nerve\w*|chicken|coward\w*|quit|fold|raise\w*|swap\w*|pretend\w*|sneak\w*|midnight)\b/gi,
  blackmail: /\b(recording\w*|blackmail\w*|photo\w*|picture\w*|footage|video\w*|film\w*|proof|evidence|secret\w*|leak\w*|send|sends|sent|price|pay|pays|paid|payment|money|demand\w*|deal|deals|expos\w*|cop(?:y|ies)|negatives?|leverage|record\w*|file|files|envelope\w*|silence|threat\w*|delete\w*|publish\w*|know|knows|knew|truth|lie|lies|lied|lying|liar|unknown|anonymous|bluff\w*|trap\w*|unmask\w*|hid(?:e|es|den|ing)|name|names|reputation|ruin\w*|trust\w*|betray\w*|phone|message\w*|screenshot\w*|owe\w*|ledger|tape\w*|confess\w*|forg(?:ery|eries|ed|er|ers)|contract\w*|signature\w*|ransom\w*|extort\w*)\b/gi,
};

export interface Report {
  id: string; title: string; ok: boolean; errors: string[]; warnings: string[];
  words: number; minPlay: number; avgPlay: number; choices: number; chapters: number; endings: number; routes: Record<string, number>;
  minChapters: number; minChoices: number; plays: number;
}

interface Cost { fall: number; exits: Map<string, number> }

export function costs(story: Story, block: number): Cost {
  const exits = new Map<string, number>();
  const put = (k: string, n: number) => { const o = exits.get(k); if (o === undefined || n < o) exits.set(k, n); };
  let cost = 0;
  for (const op of story.blocks[block]) {
    if (op[0] === 'g') { put(op[1], cost); return { fall: Infinity, exits }; }
    if (op[0] === 'e') { put('$end', cost); return { fall: Infinity, exits }; }
    if (op[0] === 'q') {
      let fall = Infinity;
      for (const o of op[3]) {
        const c = costs(story, o.b), w = countWords(o.t);
        for (const [k, n] of c.exits) put(k, cost + w + n);
        fall = Math.min(fall, w + c.fall);
      }
      if (fall === Infinity) return { fall, exits };
      cost += fall;
    } else if (op[0] === 'f') {
      let fall = op[1].some(([c]) => c === '') ? Infinity : 0;
      for (const [, b] of op[1]) {
        const c = costs(story, b);
        for (const [k, n] of c.exits) put(k, cost + n);
        fall = Math.min(fall, c.fall);
      }
      if (fall === Infinity) return { fall, exits };
      cost += fall;
    } else cost += countWords(opText(op));
  }
  return { fall: cost, exits };
}

/** How many ways lead out of each scene, scenes with exactly one way left out. */
function outline(story: Story): string {
  return Object.values(story.nodes).filter(n => n[1] >= 0).map(([b]) => {
    const to = new Set<string>();
    walk(story, b, op => { if (op[0] === 'g') to.add(op[1]); });
    return to.size;
  }).filter(n => n !== 1).join();
}

export function check(f: Found, opts: { index?: IndexEntry[]; plays?: number } = {}): Report {
  const { story, notes, problems, where } = loadStory(f);
  const errors = problems.map(p => `${p.at}  ${p.msg}`);
  const warnings: string[] = [];
  const err = (m: string) => { if (errors.length < 80) errors.push(m); };
  const warn = (m: string) => { if (warnings.length < 40) warnings.push(m); };
  const rep: Report = {
    id: f.id, title: story.title, ok: false, errors, warnings, words: 0, minPlay: 0, avgPlay: 0, choices: 0,
    chapters: story.chapters.length, endings: story.endings.length, routes: {}, minChapters: 0, minChoices: 0, plays: 0,
  };

  // --- player's second wish of 24 December: harder still, and mostly four replies. Stories finished before it are exempt. ---
  const BEFORE = 'c01 c14 c27 c02 c15 c28 c03 c16 c29 c04 c17 c30 c05 c18 c31 c06 c19 c32 c07 c20 c33 c08 c21 c34 c09 c22 c35 c10 c23 c36'.split(' ').map(x => x + 'r02');
  const hard = Number(story.id.slice(4)) >= 2 && !BEFORE.includes(story.id);
  // --- the owner's word of 27 December: ten times harder. From round 4 on, and for the last stories of round 3. ---
  const floor = Number(story.id.slice(4)) >= 4 || ['c39r03', 'c40r03'].includes(story.id) ? 20 : hard ? 17 : 14;
  let four = 0;
  // --- header ---
  for (const k of ['title', 'tagline', 'mood', 'setting'] as const) if (!story[k]) err(`story.txt  missing "${k}:"`);
  for (const k of ['premise', 'opening'] as const) if (!notes[k]) err(`story.txt  missing "${k}:"`);
  if (!story.themes.length) err('story.txt  missing "themes:"');
  else if (!story.themes.includes(themeOf(story.cat) as Theme)) {
    err(`story.txt  category ${story.cat} (${CATEGORIES[story.cat]}) belongs to "${themeOf(story.cat)}", so themes: must contain it`);
  }
  if (story.cast.length < LIMITS.cast) err(`story.txt  needs at least ${LIMITS.cast} characters, has ${story.cast.length}`);
  const full = story.cast.filter(c => (c.motive ?? '').length > 8 && (c.secret ?? '').length > 8 && c.motive !== '-' && c.secret !== '-');
  if (full.length < LIMITS.cast) err(`story.txt  at least ${LIMITS.cast} characters need their own motive and secret, only ${full.length} have both`);
  for (const c of story.cast) if (!(c.age >= 25)) err(`story.txt  ${c.name} is ${c.age}: everyone must be 25 or older`);
  if (story.endings.length < LIMITS.endings) err(`story.txt  needs at least ${LIMITS.endings} endings, has ${story.endings.length}`);
  if (!story.endings.some(e => e.hidden)) err('story.txt  mark at least one hard-to-find ending with * before its id');
  if (story.routes.length < LIMITS.routes) err(`story.txt  needs at least ${LIMITS.routes} routes, has ${story.routes.length}`);
  if (story.clues.length < 4) err(`story.txt  needs at least 4 clues, has ${story.clues.length}`);
  if (notes.twists.length < LIMITS.twists) err(`story.txt  needs at least ${LIMITS.twists} twists, has ${notes.twists.length}`);
  if (story.chapters.length < LIMITS.chaptersMin) err(`needs at least ${LIMITS.chaptersMin} chapters`);
  for (const [i, c] of story.chapters.entries()) {
    const at = where.get(`chapter ${i}`);
    if (c.show.length > 3) err(`${at}  at most 3 characters on screen`);
  }

  // --- graph ---
  const labels = Object.keys(story.nodes);
  const main = labels.filter(l => story.nodes[l][1] >= 0);
  const extra = labels.filter(l => story.nodes[l][1] < 0);
  const cost = new Map<string, Cost>();
  for (const l of labels) {
    const c = costs(story, story.nodes[l][0]);
    cost.set(l, c);
    for (const k of c.exits.keys()) if (k !== '$end' && !story.nodes[k]) err(`${where.get(l)}  "${l}" jumps to "${k}", which does not exist`);
    if (c.fall !== Infinity) err(`${where.get(l)}  "${l}" can run off its end: finish every path with "-> label" or "!end id"`);
  }
  for (const l of extra) for (const k of cost.get(l)!.exits.keys()) {
    if (k !== '$end' && story.nodes[k] && story.nodes[k][1] >= 0) err(`${where.get(l)}  echo "${l}" must not jump into the story`);
  }
  const seen = new Set<string>();
  const stack = story.start ? [story.start] : [];
  while (stack.length) {
    const l = stack.pop()!;
    if (seen.has(l) || !cost.has(l)) continue;
    seen.add(l);
    for (const k of cost.get(l)!.exits.keys()) if (k !== '$end') stack.push(k);
  }
  for (const l of main) if (!seen.has(l)) err(`${where.get(l)}  nothing leads to "${l}"`);

  // --- twists ---
  for (const t of notes.twists) {
    if (!story.nodes[t.node]) err(`story.txt  twist node "${t.node}" does not exist`);
    if (t.planted.length < 2) err(`story.txt  twist "${t.node}" needs at least 2 planted nodes`);
    for (const p of t.planted) if (!story.nodes[p]) err(`story.txt  twist "${t.node}": planted node "${p}" does not exist`);
  }

  // --- words, choices, routes ---
  rep.words = storyWords(story);
  if (rep.words < LIMITS.words) err(`only ${rep.words} words, needs ${LIMITS.words}`);
  let chat = 0, talk = 0, variants = 0, calls = 0, nameUses = 0, longest = 0;
  const reads = new Map<string, Set<number>>(), writes = new Map<string, Set<number>>(), values = new Map<string, Set<string>>();
  const note = (m: Map<string, Set<number>>, k: string, chap: number) => { (m.get(k) ?? m.set(k, new Set()).get(k)!).add(chap); };
  const readExpr = (src: string, chap: number) => {
    try { compileExpr(src, (n, v) => { note(reads, n, chap); if (v) (values.get(n) ?? values.set(n, new Set()).get(n)!).add(v); }); } catch { /* reported by the parser */ }
  };
  const readInline = (t: string, chap: number) => {
    for (const m of t.matchAll(/\{([^{}?|~]+)\?/g)) { variants++; readExpr(m[1], chap); }
    variants += (t.match(/\{~/g) ?? []).length;
    nameUses += (t.match(/\{name\}/g) ?? []).length;
    const open = (t.match(/\{/g) ?? []).length, close = (t.match(/\}/g) ?? []).length;
    if (open !== close) err(`unbalanced { } in: "${t.slice(0, 70)}"`);
  };
  const texts: { t: string; chap: number; label: string }[] = [];
  const allText: string[] = [];
  for (const l of labels) {
    const [b, chap] = story.nodes[l];
    if (chap >= 0) (rep.routes[story.nodes[l][2]] = (rep.routes[story.nodes[l][2]] ?? 0) + wordsBelow(story, b));
    walk(story, b, (op: Op) => {
      const t = opText(op);
      if (t) { texts.push({ t, chap, label: l }); allText.push(t); readInline(t, chap); longest = Math.max(longest, countWords(t)); }
      if (op[0] === 'i' || op[0] === 'o') { if (chap >= 0) chat++; }
      if (op[0] === 'd' && chap >= 0) talk++;
      if (op[0] === 'n' && chap >= 0 && /["“]/.test(t)) talk++;
      if (op[0] === 'm' || op[0] === 'r') calls++;
      if (op[0] === 'x') for (const [k] of op[1]) note(writes, k, chap);
      if (op[0] === 'c') note(writes, `clue_${op[1]}`, chap);
      if (op[0] === 'f') for (const [c] of op[1]) if (c) { readExpr(c, chap); variants++; }
      if (op[0] === 'q') {
        if (chap >= 0) { rep.choices++; if (op[3].length >= 4) four++; }
        for (const o of op[3]) {
          texts.push({ t: o.t, chap, label: l }); allText.push(o.t); readInline(o.t, chap);
          if (o.c) readExpr(o.c, chap);
          for (const [k] of o.fx ?? []) note(writes, k, chap);
          if (countWords(o.t) > 22) warn(`${where.get(l)}  long reply button (${countWords(o.t)} words): "${o.t.slice(0, 60)}..."`);
        }
        if (op[1] && countWords(op[1]) > 30) warn(`${where.get(l)}  long choice prompt`);
      }
      if (op[0] === 'n' && countWords(t) > 95) warn(`${where.get(l)}  paragraph of ${countWords(t)} words, split it for a phone screen`);
      if ((op[0] === 'i' || op[0] === 'o') && countWords(t) > 45) warn(`${where.get(l)}  chat message of ${countWords(t)} words, too long for a text`);
    });
  }
  if (hard && four < rep.choices * 0.6) err(`only ${four} of ${rep.choices} choices have four replies, needs 60 of 100`);
  if (rep.choices < LIMITS.choices) err(`only ${rep.choices} choice points, needs ${LIMITS.choices}`);
  if (chat < LIMITS.chat) err(`only ${chat} chat messages, needs ${LIMITS.chat}`);
  if (talk < LIMITS.talk) err(`only ${talk} dialogue lines, needs ${LIMITS.talk}`);
  if (nameUses < 5) err(`uses {name} only ${nameUses} times, needs 5 or more`);
  if (nameUses > 90) warn(`uses {name} ${nameUses} times, that is a lot`);
  if (variants < LIMITS.variants) err(`only ${variants} replay variations ({~a|b}, {flag ? a | b}, {if}), needs ${LIMITS.variants}`);
  for (const r of story.routes) {
    const w = rep.routes[r.id] ?? 0;
    if (w < LIMITS.routeWords) err(`route "${r.id}" has only ${w} words of its own (mark its nodes ":: label @${r.id}"), needs ${LIMITS.routeWords}`);
    let q = 0;
    for (const l of main) if (story.nodes[l][2] === r.id) walk(story, story.nodes[l][0], op => { if (op[0] === 'q') q++; });
    if (q < LIMITS.routeChoices) err(`route "${r.id}" has only ${q} choices of its own, needs ${LIMITS.routeChoices}`);
  }

  // --- memory: flags set early and used later ---
  const auto = new Set<string>([...METERS, 'run', 'campaign', 'end', ...Object.keys(story.vary)]);
  let callbacks = 0;
  for (const [k, chaps] of reads) {
    if (auto.has(k)) continue;
    const w = writes.get(k);
    if (!w) { err(`condition uses "${k}" but nothing ever sets it`); continue; }
    if ([...chaps].some(c => c < 0 || [...w].some(x => x >= 0 && x !== c))) callbacks++;
  }
  if (callbacks < LIMITS.callbacks) err(`only ${callbacks} choices are remembered in a later chapter, needs ${LIMITS.callbacks} (set a flag, test it later)`);
  const unused = [...writes.keys()].filter(k => !reads.has(k) && !auto.has(k) && !k.startsWith('clue_'));
  if (unused.length) warn(`set but never used (use them later or remove them): ${unused.join(', ')}`);
  if (unused.length > 12) err(`${unused.length} flags are set but never used: let characters remember them, or remove them`);
  for (const [k, vals] of Object.entries(story.vary)) for (const v of values.get(k) ?? []) if (!vals.includes(v)) err(`"${k}=${v}" is not one of the vary values (${vals.join(', ')})`);
  for (const v of values.get('end') ?? []) if (!story.endings.some(e => e.id === v)) err(`echo.txt  condition uses ending "${v}", which does not exist`);
  const cluesUsed = new Set([...writes.keys()].filter(k => k.startsWith('clue_')).map(k => k.slice(5)));
  for (const c of story.clues) if (!cluesUsed.has(c.id)) err(`clue "${c.id}" is never given to the player (!clue ${c.id})`);

  // --- shortest playthrough ---
  if (story.start && story.nodes[story.start]) {
    const dist = new Map<string, number>([[story.start, 0]]);
    const open = new Set([story.start]);
    let best = Infinity;
    while (open.size) {
      let l = '', d = Infinity;
      for (const x of open) if (dist.get(x)! < d) { d = dist.get(x)!; l = x; }
      open.delete(l);
      for (const [k, n] of cost.get(l)?.exits ?? []) {
        if (k === '$end') best = Math.min(best, d + n);
        else if (cost.has(k) && d + n < (dist.get(k) ?? Infinity)) { dist.set(k, d + n); open.add(k); }
      }
    }
    rep.minPlay = best === Infinity ? 0 : best;
    if (rep.minPlay < LIMITS.playWords) err(`the shortest playthrough has ${rep.minPlay} words, needs ${LIMITS.playWords}`);
  }

  // --- Secret Mode material ---
  if (!story.hook) err('echo.txt  needs a ":: hook" node that throws her into this story in Secret Mode');
  else {
    const w = wordsBelow(story, story.nodes.hook[0]);
    if (w < 60) err(`echo.txt  the hook has ${w} words, needs 60-200`);
  }
  if (story.echoes.length < 4) err(`echo.txt  needs at least 4 echoes (":: echo_name {if end=...}"), has ${story.echoes.length}`);
  for (const [l] of story.echoes) {
    let q = 0;
    walk(story, story.nodes[l][0], op => { if (op[0] === 'q') q++; });
    if (!q) err(`echo.txt  "${l}" needs a choice`);
  }
  for (const e of story.endings) {
    const n = story.echoes.filter(([, c]) => { try { return !c || !!compileExpr(c)({ end: e.id }); } catch { return false; } }).length;
    const loose = story.echoes.filter(([, c]) => c.includes('end=') === false).length;
    if (n + loose < 1) err(`echo.txt  no echo fits the ending "${e.id}"`);
  }

  // --- content rules ---
  for (const { t, label } of texts) {
    const p = plain(t);
    let m = EXPLICIT.exec(p); if (m) err(`${where.get(label)}  too explicit: "${m[0]}" in "${p.slice(Math.max(0, m.index - 30), m.index + 40).trim()}"`);
    m = VIOLENCE.exec(p); if (m) err(`${where.get(label)}  not allowed: "${m[0]}"`);
    m = MINORS.exec(p); if (m) err(`${where.get(label)}  no minors, not even mentioned: "${m[0]}" in "${p.slice(Math.max(0, m.index - 30), m.index + 40).trim()}"`);
  }
  const body = allText.map(plain).join('\n');
  for (const [re, max, label] of TIRED) {
    const n = (body.match(re) ?? []).length;
    if (n > max) err(`tired phrase "${label}" used ${n} times, allowed ${max}: rewrite`);
  }
  // Round 5 had drifted into "he'd looked, there'd been" and stretched shouting. Decision 20 stops that from coming back.
  if (Number(story.id.slice(4)) >= 5) {
    const had = (body.match(/\w['’]d\b/g) ?? []).length / (rep.words / 1000);
    if (had > 12) err(`"he'd, you'd, there'd" ${had.toFixed(1)} times per 1000 words, allowed 12: write plain present tense`);
    const long = (body.match(/([A-Za-z])\1\1+/g) ?? []).length / (rep.words / 1000);
    if (long > 5) err(`stretched words (NOOOO) ${long.toFixed(1)} per 1000 words, allowed 5: write them normally`);
  }
  const dashes = (body.match(/[—–]/g) ?? []).length;
  if (dashes / (rep.words / 1000) > 5) err(`${dashes} dashes (—) is ${(dashes / (rep.words / 1000)).toFixed(1)} per 1000 words, allowed 5: use full stops and commas`);
  const sent = new Map<string, number>();
  for (const s of body.split(/(?<=[.!?])\s+|\n/)) {
    const k = s.trim().toLowerCase();
    if (countWords(k) >= 7) sent.set(k, (sent.get(k) ?? 0) + 1);
  }
  const reps = [...sent].filter(([, n]) => n > 1);
  if (reps.length > 6) err(`${reps.length} long sentences appear more than once, e.g. "${reps[0][0].slice(0, 70)}"`);
  else for (const [s, n] of reps) warn(`repeated ${n}x: "${s.slice(0, 80)}"`);

  // --- theme check, per chapter ---
  const byChap = new Map<number, string>();
  for (const x of texts) if (x.chap >= 0) byChap.set(x.chap, `${byChap.get(x.chap) ?? ''} ${plain(x.t)}`);
  for (const th of story.themes) {
    if (!LEX[th]) continue;
    const d = ((body.match(LEX[th]) ?? []).length / Math.max(1, countWords(body))) * 100;
    if (d < 1) err(`theme check: "${th}" is declared but the story is barely about it (${d.toFixed(1)} per 100 words)`);
  }
  // --- intensity: from round 2 on every chapter has to put her on display (guide, chapter 4) ---
  const heat: string[] = [];
  for (const [c, t] of byChap) {
    const n = (t.match(PRESSURE) ?? []).length / Math.max(1, countWords(t)) * 1000;
    heat.push(n.toFixed(0));
    if (Number(story.id.slice(4)) >= 2 && n < floor) err(`intensity: chapter "${story.chapters[c].title}" is too mild (${n.toFixed(0)} pressure words per 1000, needs ${floor}): put her on display, let it cost her something`);
  }
  if (process.argv.includes('--heat')) console.log(`heat ${story.id} ${heat.join(' ')}`);
  for (const [c, t] of byChap) {
    const n = story.themes.reduce((a, th) => a + ((t.match(LEX[th]) ?? []).length), 0) / Math.max(1, countWords(t)) * 100;
    if (n < 1.2) err(`theme check: chapter "${story.chapters[c].title}" is not clearly about ${story.themes.join(' / ')}`);
  }

  // --- outline: where the story splits. The first 117 stories used one outline 39 times, never again. ---
  if (floor === 20) {
    const mine = outline(story), same = findStories().filter(x => x.id !== f.id && outline(loadStory(x).story) === mine);
    if (same.length >= 10) err(`same outline as ${same.length} other stories (${same.slice(0, 4).map(x => x.id).join(', ')}...): let it split and join somewhere else`);
  }

  // --- names already used elsewhere ---
  if (opts.index) {
    const others = opts.index.filter(e => e.id !== f.id);
    for (const c of story.cast) {
      const nm = c.name.replace(/["'“”‘’].*?["'“”‘’]/g, '').trim();
      if (c.art === '-' && !/\s/.test(nm)) continue;
      const hit = others.find(e => e.cast.includes(c.name));
      if (hit && /\s/.test(nm)) err(`story.txt  the name "${c.name}" is already used in ${hit.id}`);
      const parts = nm.split(/\s+/);
      const first = parts[0], last = parts[parts.length - 1];
      const a = others.filter(e => e.cast.some(n => n.split(/\s+/)[0] === first));
      if (a.some(e => e.id.slice(0, 3) === f.id.slice(0, 3))) err(`story.txt  first name "${first}" is already used in this category (${a.find(e => e.id.slice(0, 3) === f.id.slice(0, 3))!.id})`);
      else if (a.length >= 4) err(`story.txt  first name "${first}" is already used in ${a.length} stories, choose another`);
      if (parts.length > 1) {
        const b = others.filter(e => e.cast.some(n => n.split(/\s+/).pop() === last));
        if (b.length >= 3) err(`story.txt  surname "${last}" is already used in ${b.length} stories, choose another`);
      }
    }
    const same = others.find(e => e.title.toLowerCase() === story.title.toLowerCase());
    if (same) err(`story.txt  the title is already used by ${same.id}`);
  }

  // --- bots ---
  if (!problems.length && story.start && ![...cost.values()].some(c => c.fall !== Infinity) && !errors.some(e => e.includes('does not exist') || e.includes('is not in the'))) {
    bots(story, rep, err, where, opts.plays ?? 6000);
  } else warn('bots did not play: fix the errors above first');

  rep.ok = errors.length === 0;
  return rep;
}

function bots(story: Story, rep: Report, err: (m: string) => void, where: Map<string, string>, maxPlays: number) {
  const optSeen = new Map<string, number>(), blockSeen = new Set<number>(), endSeen = new Map<string, number>();
  const allOpts = new Map<string, string>(), blockOwner = new Map<number, string>();
  for (const [l, [b, chap]] of Object.entries(story.nodes)) {
    if (chap < 0) continue;
    blockOwner.set(b, l);
    walk(story, b, op => {
      if (op[0] === 'q') for (const o of op[3]) { allOpts.set(o.id, `${l}: "${o.t}"`); blockOwner.set(o.b, l); }
      if (op[0] === 'f') for (const [, x] of op[1]) if (story.blocks[x].length) blockOwner.set(x, l);
    });
  }
  let total = 0, plays = 0;
  let minCh = Infinity, minQ = Infinity;
  const done = () => optSeen.size >= allOpts.size && blockSeen.size >= blockOwner.size && endSeen.size >= story.endings.length;
  for (; plays < maxPlays; plays++) {
    if (plays >= 80 && done()) break;
    const r = rng(plays * 7919 + 17);
    // three kinds of player: curious, random, and one with a fixed taste for one position
    const mood = plays % 5, taste = Math.floor(r() * 4);
    let words = 0, q = 0, guard = 0;
    const run = new Run(story, { name: 'Robin', seed: Math.floor(r() * 1e9), run: (plays % 6) + 1 });
    blockSeen.add(story.nodes[story.start][0]);
    run.trace = b => blockSeen.add(b);
    try {
      for (;;) {
        if (++guard > 6000) { err(`a bot is stuck in a loop near "${run.s.nd}"`); return; }
        const b = run.next();
        if (b.k === 'end') {
          endSeen.set(b.id, (endSeen.get(b.id) ?? 0) + 1);
          break;
        }
        if ('t' in b) {
          words += countWords(b.t);
          if (/[{}]|undefined|NaN|\s\|\s/.test(b.t) || !b.t) { err(`${where.get(run.s.nd)}  broken or empty text on screen: "${b.t.slice(0, 80)}"`); return; }
        }
        if (b.k === 'choice') {
          q++;
          const raw = [b.prompt ?? '', ...b.opts.map(o => o.t)].find((x, i) => /[{}]|undefined|NaN|\s\|\s/.test(x) || (i > 0 && !x.trim()));
          if (raw !== undefined) { err(`${where.get(run.s.nd)}  broken or empty text on a button or question: "${raw.slice(0, 80)}"`); return; }
          if (b.opts.length < 3) { err(`${where.get(run.s.nd)}  only ${b.opts.length} replies visible at "${b.prompt || b.opts[0]?.t}", must always be 3 or 4`); return; }
          let pick = b.opts[Math.floor(r() * b.opts.length)];
          if (mood < 2) pick = b.opts.reduce((a, o) => ((optSeen.get(o.id) ?? 0) < (optSeen.get(a.id) ?? 0) ? o : a), pick);
          else if (mood === 2 && r() < 0.8) pick = b.opts[Math.min(taste, b.opts.length - 1)];
          optSeen.set(pick.id, (optSeen.get(pick.id) ?? 0) + 1);
          run.choose(pick.i);
        }
      }
    } catch (e) { err(`crash while playing: ${(e as Error).message}`); return; }
    total += words; minCh = Math.min(minCh, run.s.cc); minQ = Math.min(minQ, q);
  }
  rep.plays = plays; rep.avgPlay = Math.round(total / Math.max(1, plays)); rep.minChapters = minCh; rep.minChoices = minQ;
  if (minCh < LIMITS.chaptersMin) err(`some playthroughs have only ${minCh} chapters, every playthrough needs ${LIMITS.chaptersMin}-${LIMITS.chaptersMax}`);
  if (minQ < 9) err(`some playthroughs have only ${minQ} choices, every playthrough needs 9 or more`);
  for (const e of story.endings) if (!endSeen.has(e.id)) err(`ending "${e.id}" was never reached in ${plays} bot plays`);
  for (const [id, t] of allOpts) if (!optSeen.has(id)) err(`reply never offered in ${plays} bot plays: ${t.slice(0, 90)}`);
  for (const [b, l] of blockOwner) if (!blockSeen.has(b)) {
    const first = story.blocks[b].map(opText).find(Boolean) ?? '';
    err(`${where.get(l)}  text never shown in ${plays} bot plays (condition cannot be true?): "${first.slice(0, 70)}"`);
  }
}

export interface IndexEntry { id: string; slug: string; title: string; cast: string[]; words: number; minPlay: number; choices: number; endings: number; premise: string; opening: string; twists: string[]; themes: string[]; ends: string[] }
export const INDEX = join(ROOT, 'content', 'index.json');
export const readIndex = (): IndexEntry[] => (existsSync(INDEX) ? (JSON.parse(readFileSync(INDEX, 'utf8')) as IndexEntry[]) : []);

if (process.argv[1]?.endsWith('validate.ts')) {
  const args = process.argv.slice(2);
  const all = args.includes('--all'), quiet = args.includes('--quiet');
  const index = readIndex();
  const list = all ? findStories() : args.filter(a => !a.startsWith('--')).map(a => {
    const f = describeDir(a);
    if (!f) { console.error(`${a}: folder must look like content/stories/c02/r01-some-story`); process.exit(2); }
    return f;
  });
  let failed = 0, words = 0;
  for (const f of list) {
    const r = check(f, { index });
    words += r.words;
    if (!r.ok) failed++;
    if (quiet && r.ok) continue;
    const routes = Object.entries(r.routes).map(([k, n]) => `${k || 'shared'} ${n}`).join(', ');
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id} "${r.title}"  words ${r.words} | shortest play ${r.minPlay} | average play ${r.avgPlay} | choices ${r.choices} (min ${r.minChoices} per play) | chapters ${r.chapters} (min ${r.minChapters} per play) | endings ${r.endings} | ${routes}`);
    for (const e of r.errors) console.log(`  ERROR ${e}`);
    if (!all) for (const w of r.warnings) console.log(`  warn  ${w}`);
  }
  if (all) console.log(`${list.length} stories, ${failed} failed, ${words} words`);
  process.exit(failed ? 1 : 0);
}
