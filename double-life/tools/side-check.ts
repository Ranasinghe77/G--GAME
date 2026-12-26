// Checks the side stories (duet/, gemini/). Lighter than the checker of the main stories.
// Used by duet/check.ts and, bundled into one file by tools/bundle-gemini-check.sh, by gemini/check.mjs.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseStory, type SourceFile } from '../src/engine/parse.ts';
import type { Story } from '../src/engine/types.ts';
import { Run } from '../src/engine/runtime.ts';
import { countWords, opText, plain, rng, storyWords, walk } from './lib.ts';
import { costs, EXPLICIT, MINORS, PRESSURE, readIndex, VIOLENCE } from './validate.ts';

const NEED = { words: 4000, strictWords: 6000, chapters: 3, choices: 10, endings: 3, cast: 3 };
/** strict also refuses text and names copied from one story to the next */
export interface Shelf { /** pressure words per 1000 that every chapter needs, 0 = not checked */ heat: number; home: string; letter: string; usage: string; strict: boolean }

export function sideCheck({ home: HOME, letter, usage, strict, heat }: Shelf) {
const titleOf = (dir: string) => /^title:\s*(.*)$/m.exec(readFileSync(join(dir, 'story.txt'), 'utf8'))?.[1].trim().toLowerCase() ?? '';
const stories = () => readdirSync(HOME).sort().map(n => join(HOME, n)).filter(d => statSync(d).isDirectory());

function check(dir: string): { errors: string[]; words: number; title: string } {
  const errors: string[] = [], err = (m: string) => { errors.push(m); };
  const name = basename(dir), example = name.startsWith(`${letter}000-`);
  if (!new RegExp(`^${letter}\\d{3}-[a-z0-9-]+$`).test(name)) err(`the folder "${name}" must be named like ${letter}001-short-title`);
  if (!existsSync(join(dir, 'story.txt'))) return { errors: [...errors, 'story.txt is missing'], words: 0, title: name };
  const files = readdirSync(dir);
  const read = (n: string): SourceFile => ({ name: n, text: readFileSync(join(dir, n), 'utf8') });
  const chapters = files.filter(n => /^\d+[a-z0-9_-]*\.txt$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  const { story, problems, where } = parseStory(name.slice(0, 4), read('story.txt'), chapters.map(read));
  for (const p of problems) err(`${p.at}  ${p.msg}`);

  for (const k of ['title', 'tagline', 'mood', 'setting'] as const) if (!story[k]) err(`story.txt  missing "${k}:"`);
  if (!story.themes.length) err('story.txt  missing "themes:"');
  for (const c of story.cast) if (!(c.age >= 25)) err(`story.txt  ${c.name} must be 25 or older`);
  const other = readIndex().find(e => e.title.toLowerCase() === story.title.toLowerCase());
  if (other) err(`story.txt  the main story ${other.id} already has this title`);
  for (const d of example ? [] : stories()) {
    if (d === dir || !existsSync(join(d, 'story.txt'))) continue;
    if (basename(d).slice(0, 4) === name.slice(0, 4)) err(`the number ${name.slice(0, 4)} is used twice, also by ${basename(d)}`);
    if (titleOf(d) === story.title.toLowerCase()) err(`story.txt  ${basename(d)} already has this title`);
  }

  const spine = new Map<string, number>();
  if (strict && !example && !problems.length) craft(story).forEach(err);
  if (strict && !example) copied(dir, chapters, story.cast.map(c => c.name)).forEach(err);

  const pictures = files.filter(n => /\.(webp|png|jpe?g)$/i.test(n));
  if (pictures.length && !files.includes('picture.txt')) err('picture.txt is missing: say where the picture comes from');
  for (const p of pictures) if (statSync(join(dir, p)).size > 400 * 1024) err(`${p} is larger than 400 KB`);

  const said = story.chapters.map(() => '');
  let choices = 0, linked = true;
  for (const [label, [block, chap]] of Object.entries(story.nodes)) {
    const c = costs(story, block);
    if (c.fall !== Infinity) { linked = false; err(`${where.get(label)}  "${label}" must finish with "-> scene" or "!end ending"`); }
    for (const to of c.exits.keys()) if (to !== '$end' && !story.nodes[to]) { linked = false; err(`${where.get(label)}  "${label}" jumps to "${to}", which does not exist`); }
    walk(story, block, op => {
      const texts = [opText(op)];
      if (op[0] === 'q') { choices++; texts.push(...op[3].map(o => o.t)); }
      if (chap >= 0) said[chap] += ` ${texts.map(plain).join(' ')}`;
      for (const t of texts.map(plain)) for (const [rule, why] of [[EXPLICIT, 'too explicit'], [VIOLENCE, 'not allowed'], [MINORS, 'no minors, not even mentioned']] as const) {
        const m = rule.exec(t);
        if (m) err(`${where.get(label)}  ${why}: "${m[0]}"`);
      }
    });
  }
  const words = storyWords(story);
  if (!example) for (const [what, has, need] of [['words', words, strict ? NEED.strictWords : NEED.words], ['chapters', story.chapters.length, NEED.chapters], ['choices', choices, NEED.choices],
    ['endings', story.endings.length, NEED.endings], ['characters', story.cast.length, NEED.cast]] as const) if (has < need) err(`only ${has} ${what}, needs ${need}`);

  const heats = said.map(t => (t.match(PRESSURE) ?? []).length / Math.max(1, countWords(t)) * 1000);
  if (process.argv.includes('--heat')) console.log(`heat ${name} ${heats.map(h => h.toFixed(0)).join(' ')}`);
  if (heat && !example) heats.forEach((h, i) => {
    if (h < heat) err(`chapter "${story.chapters[i].title}" is too mild (${h.toFixed(0)} pressure words per 1000, needs ${heat}): add a scene from INTENSITY.md, do not just sprinkle words`);
  });

  if (!story.start) err('there is no scene');
  else if (linked && !problems.length) play();
  return { errors, words, title: story.title };

  function play() {
    const ends = new Set<string>(), seen = new Set<number>([story.nodes[story.start][0]]);
    const N = 1500;
    for (let n = 0; n < N; n++) {
      const here = new Set<number>([story.nodes[story.start][0]]);
      const r = rng(n * 7919 + 17), run = new Run(story, { name: 'Robin', seed: n + 1, run: (n % 3) + 1 });
      run.trace = b => { seen.add(b); here.add(b); };
      try {
        for (let step = 0; ; step++) {
          if (step > 4000) return err(`the story runs in a circle near "${run.s.nd}"`);
          const b = run.next();
          if (b.k === 'end') { ends.add(b.id); for (const [l, [x]] of Object.entries(story.nodes)) if (here.has(x)) spine.set(l, (spine.get(l) ?? 0) + 1); break; }
          if ('t' in b && (!b.t || /[{}]|undefined|NaN/.test(b.t))) return err(`${where.get(run.s.nd)}  broken text: "${b.t.slice(0, 60)}"`);
          if (b.k === 'choice') {
            if (b.opts.length < 3) return err(`${where.get(run.s.nd)}  only ${b.opts.length} replies can be seen, needs 3`);
            run.choose(b.opts[Math.floor(r() * b.opts.length)].i);
          }
        }
      } catch (e) { return err(`crash while playing: ${(e as Error).message}`); }
    }
    for (const e of story.endings) if (!ends.has(e.id)) err(`the ending "${e.id}" was never reached`);
    const some = Object.entries(story.nodes).filter(([l, [b]]) => !story.blocks[b].some(o => o[0] === 'e') && (spine.get(l) ?? 0) < N).length;
    if (strict && !example && some < 4) err(`every player sees the same scenes: only ${some} scenes (without the endings) depend on her choices, needs 4. Let choices lead to different events`);
    for (const [l, [b]] of Object.entries(story.nodes)) if (!seen.has(b)) err(`${where.get(l)}  the scene "${l}" was never reached`);
  }
}

/** Where a reply leads: the scene it jumps to, or '' if it falls through to the text below. */
const leadsTo = (story: Story, block: number): string => {
  for (const o of story.blocks[block]) if (o[0] === 'g' || o[0] === 'e') return o[1];
  return '';
};

/** Is there a jump that only some earlier choice makes possible? */
function earned(story: Story, block: number, inside: boolean): boolean {
  return story.blocks[block].some(o =>
    ((o[0] === 'g' || o[0] === 'e') && inside)
    || (o[0] === 'q' && o[3].some(x => earned(story, x.b, inside || !!x.c)))
    || (o[0] === 'f' && o[1].some(([, b]) => earned(story, b, true))));
}

/** Does the story really branch, and is it written with a light hand? Limits measured on the main stories and Duet's. */
function craft(story: Story): string[] {
  const out: string[] = [];
  let turns = 0, text = '';
  for (const [b] of Object.values(story.nodes)) walk(story, b, op => {
    text += ` ${plain(opText(op))}`;
    if (op[0] !== 'q') return;
    text += ` ${op[3].map(o => plain(o.t)).join(' ')}`;
    if (new Set(op[3].map(o => leadsTo(story, o.b))).size > 1) turns++;
  });
  if (turns < 3) out.push(`only ${turns} choices lead to different scenes, needs 3: a choice that changes one paragraph and then goes on the same way is not a choice`);
  if (!Object.values(story.nodes).some(([b, chap]) => chap >= 0 && earned(story, b, false))) {
    out.push('no path or ending depends on an earlier choice: put a jump inside {if flag}, or give a reply {if flag}, so that what she did before opens or closes a door');
  }
  const per = (re: RegExp) => (text.match(re) ?? []).length / Math.max(1, countWords(text)) * 1000;
  for (const [what, re, max] of [
    ['words ending in -ly', /\b[a-z]{3,}ly\b/gi, 12], ['exclamation marks', /!/g, 8], ['"straight"', /\bstraight\b/gi, 3],
    ['"crimson", "scarlet"', /\b(?:crimson|scarlet)\b/gi, 1.5],
    ['"flat", "dead", "sharp", "clean", "faint", "crisp", "plain", "raw" together', /\b(?:flat|dead|sharp|clean|faint|crisp|plain|raw)\b/gi, 4],
    ['"ears", "cheeks", "face", "neck", "throat", "collarbone" together', /\b(?:ears|cheeks?|face|neck|throat|collarbone)\b/gi, 5],
  ] as const) if (per(re) > max) out.push(`${what}: ${per(re).toFixed(1)} per 1000 words, at most ${max}. Write plainly`);
  return out;
}

/** The bare skeleton (scenes in order, their choices, where every reply leads) and its outline (how many ways lead out of each scene). */
function skeleton(dir: string): { bones: string; outline: string } {
  const read = (n: string): SourceFile => ({ name: n, text: readFileSync(join(dir, n), 'utf8') });
  const names = readdirSync(dir).filter(n => /^\d+[a-z0-9_-]*\.txt$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  const { story } = parseStory('x001', read('story.txt'), names.map(read));
  const ids = Object.keys(story.nodes);
  const ways: number[] = [];
  const bones = ids.map(l => {
    let s = '';
    const to = new Set<string>();
    walk(story, story.nodes[l][0], op => {
      if (op[0] === 'q') s += `q${op[3].map(o => ids.indexOf(leadsTo(story, o.b))).join()}`;
      if (op[0] === 'g') { s += `>${ids.indexOf(op[1])}`; to.add(op[1]); }
    });
    ways.push(to.size);
    return s;
  }).join('|');
  return { bones, outline: ways.filter(n => n !== 1).join() };
}

/** Long sentences of a story, once each, and how many of them it says twice. */
function sentences(dir: string, names: string[]): { all: Set<string>; twice: string[] } {
  const all = new Set<string>(), twice: string[] = [];
  for (const n of names) for (const line of readFileSync(join(dir, n), 'utf8').split('\n')) {
    if (/^\s*(::|==|!|->|\{(?:if|elif|else|\/if)|\/\/)/.test(line)) continue;
    const body = line.trim().replace(/^[*?<>]\s*>?\s*/, '').replace(/^[a-z][a-z0-9_]*(?: \([a-z]+\))?:\s+/, '');
    for (const s of body.split(/(?<=[.!?])\s+/)) {
      const k = plain(s).toLowerCase().replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim();
      if (k.split(' ').length < 7) continue;
      if (all.has(k)) twice.push(k); else all.add(k);
    }
  }
  return { all, twice };
}

function copied(dir: string, names: string[], cast: string[]): string[] {
  const out: string[] = [], mine = sentences(dir, names), mineBones = skeleton(dir), twins: string[] = [], cousins: string[] = [];
  if (mine.twice.length > 4) out.push(`${mine.twice.length} long sentences are repeated inside the story, e.g. "${mine.twice[0].slice(0, 60)}"`);
  for (const d of stories()) {
    if (d === dir || !existsSync(join(d, 'story.txt'))) continue;
    const other = skeleton(d);
    if (other.bones === mineBones.bones) twins.push(basename(d).slice(0, 4));
    else if (other.outline === mineBones.outline) cousins.push(basename(d).slice(0, 4));
    const theirs = sentences(d, readdirSync(d).filter(n => /^\d+[a-z0-9_-]*\.txt$/.test(n))).all;
    const same = [...mine.all].filter(s => theirs.has(s));
    if (same.length > 2) out.push(`${same.length} long sentences are the same as in ${basename(d)}, e.g. "${same[0].slice(0, 60)}": write them new`);
    const head = readFileSync(join(d, 'story.txt'), 'utf8');
    for (const n of cast) if (/\s/.test(n) && head.includes(`| ${n} |`)) out.push(`story.txt  the name "${n}" is already used in ${basename(d)}`);
  }
  if (cousins.length > 9) out.push(`same outline as ${cousins.slice(0, 5).join(', ')}: the story splits and joins in the same places. At most ten stories may share an outline`);
  if (twins.length) out.push(`same skeleton as ${twins.slice(0, 5).join(', ')}${twins.length > 5 ? ` and ${twins.length - 5} more` : ''}: the same scenes and choices in the same order. Build this story differently`);
  return out;
}

const args = process.argv.slice(2);
const list = args.includes('--all') ? stories() : args.filter(a => !a.startsWith('--')).map(a => resolve(a));
if (!list.length && !args.includes('--all')) { console.error(`usage: ${usage}`); process.exit(2); }
let passed = 0, total = 0;
for (const dir of list) {
  const r = check(dir);
  console.log(`${r.errors.length ? 'FAIL' : 'PASS'} ${basename(dir)} "${r.title}"  ${r.words} words`);
  for (const e of r.errors.slice(0, 40)) console.log(`  ${e}`);
  if (!r.errors.length) { passed++; total += r.words; }
}
if (list.length !== 1) console.log(`${passed} of ${list.length} stories pass, ${total} words`);
process.exit(passed === list.length ? 0 : 1);
}
