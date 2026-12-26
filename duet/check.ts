// Checks Duet's stories. Lighter than the checker of the main stories.
//   node duet/check.ts duet/stories/d001-short-title
//   node duet/check.ts --all
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseStory, type SourceFile } from '../double-life/src/engine/parse.ts';
import { Run } from '../double-life/src/engine/runtime.ts';
import { opText, plain, rng, storyWords, walk } from '../double-life/tools/lib.ts';
import { costs, EXPLICIT, MINORS, readIndex, VIOLENCE } from '../double-life/tools/validate.ts';

const NEED = { words: 4000, chapters: 3, choices: 10, endings: 3, cast: 3 };
const HOME = join(dirname(fileURLToPath(import.meta.url)), 'stories');
const titleOf = (dir: string) => /^title:\s*(.*)$/m.exec(readFileSync(join(dir, 'story.txt'), 'utf8'))?.[1].trim().toLowerCase() ?? '';
const stories = () => readdirSync(HOME).sort().map(n => join(HOME, n)).filter(d => statSync(d).isDirectory());

function check(dir: string): { errors: string[]; words: number; title: string } {
  const errors: string[] = [], err = (m: string) => { errors.push(m); };
  const name = basename(dir), example = name.startsWith('d000-');
  if (!/^d\d{3}-[a-z0-9-]+$/.test(name)) err(`the folder "${name}" must be named like d001-short-title`);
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

  const pictures = files.filter(n => /\.(webp|png|jpe?g)$/i.test(n));
  if (pictures.length && !files.includes('picture.txt')) err('picture.txt is missing: say where the picture comes from');
  for (const p of pictures) if (statSync(join(dir, p)).size > 400 * 1024) err(`${p} is larger than 400 KB`);

  let choices = 0, linked = true;
  for (const [label, [block]] of Object.entries(story.nodes)) {
    const c = costs(story, block);
    if (c.fall !== Infinity) { linked = false; err(`${where.get(label)}  "${label}" must finish with "-> scene" or "!end ending"`); }
    for (const to of c.exits.keys()) if (to !== '$end' && !story.nodes[to]) { linked = false; err(`${where.get(label)}  "${label}" jumps to "${to}", which does not exist`); }
    walk(story, block, op => {
      const texts = [opText(op)];
      if (op[0] === 'q') { choices++; texts.push(...op[3].map(o => o.t)); }
      for (const t of texts.map(plain)) for (const [rule, why] of [[EXPLICIT, 'too explicit'], [VIOLENCE, 'not allowed'], [MINORS, 'no minors, not even mentioned']] as const) {
        const m = rule.exec(t);
        if (m) err(`${where.get(label)}  ${why}: "${m[0]}"`);
      }
    });
  }
  const words = storyWords(story);
  if (!example) for (const [what, has, need] of [['words', words, NEED.words], ['chapters', story.chapters.length, NEED.chapters], ['choices', choices, NEED.choices],
    ['endings', story.endings.length, NEED.endings], ['characters', story.cast.length, NEED.cast]] as const) if (has < need) err(`only ${has} ${what}, needs ${need}`);

  if (!story.start) err('there is no scene');
  else if (linked && !problems.length) play();
  return { errors, words, title: story.title };

  function play() {
    const ends = new Set<string>(), seen = new Set<number>([story.nodes[story.start][0]]);
    for (let n = 0; n < 1500; n++) {
      const r = rng(n * 7919 + 17), run = new Run(story, { name: 'Robin', seed: n + 1, run: (n % 3) + 1 });
      run.trace = b => { seen.add(b); };
      try {
        for (let step = 0; ; step++) {
          if (step > 4000) return err(`the story runs in a circle near "${run.s.nd}"`);
          const b = run.next();
          if (b.k === 'end') { ends.add(b.id); break; }
          if ('t' in b && (!b.t || /[{}]|undefined|NaN/.test(b.t))) return err(`${where.get(run.s.nd)}  broken text: "${b.t.slice(0, 60)}"`);
          if (b.k === 'choice') {
            if (b.opts.length < 3) return err(`${where.get(run.s.nd)}  only ${b.opts.length} replies can be seen, needs 3`);
            run.choose(b.opts[Math.floor(r() * b.opts.length)].i);
          }
        }
      } catch (e) { return err(`crash while playing: ${(e as Error).message}`); }
    }
    for (const e of story.endings) if (!ends.has(e.id)) err(`the ending "${e.id}" was never reached`);
    for (const [l, [b]] of Object.entries(story.nodes)) if (!seen.has(b)) err(`${where.get(l)}  the scene "${l}" was never reached`);
  }
}

const args = process.argv.slice(2);
const list = args.includes('--all') ? stories() : args.map(a => resolve(a));
if (!list.length && !args.includes('--all')) { console.error('usage: node duet/check.ts duet/stories/d001-short-title   or   --all'); process.exit(2); }
let passed = 0, total = 0;
for (const dir of list) {
  const r = check(dir);
  console.log(`${r.errors.length ? 'FAIL' : 'PASS'} ${basename(dir)} "${r.title}"  ${r.words} words`);
  for (const e of r.errors.slice(0, 40)) console.log(`  ${e}`);
  if (!r.errors.length) { passed++; total += r.words; }
}
if (list.length !== 1) console.log(`${passed} of ${list.length} stories pass, ${total} words`);
process.exit(passed === list.length ? 0 : 1);
