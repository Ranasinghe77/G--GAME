// Finishes a story: validate, compare with the library, add to the index, update PROGRESS.md.
// Call it through tools/finish.sh, which also locks, commits and pushes.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES, describeDir, findStories, loadStory, ROOT, themeOf } from './lib.ts';
import { check, INDEX, readIndex, type IndexEntry } from './validate.ts';
import { against } from './similarity.ts';

const arg = process.argv[2];
const rebuild = arg === '--rebuild';
let index = readIndex();

function entry(dir: ReturnType<typeof describeDir> & object): IndexEntry | null {
  const r = check(dir, { index });
  if (!r.ok) {
    console.log(`FAIL ${r.id} "${r.title}" words ${r.words}`);
    for (const e of r.errors) console.log(`  ERROR ${e}`);
    return null;
  }
  const { story, notes } = loadStory(dir);
  return {
    id: r.id, slug: dir.slug, title: story.title, cast: story.cast.filter(c => c.art !== '-').map(c => c.name), words: r.words, minPlay: r.minPlay,
    choices: r.choices, endings: r.endings, premise: notes.premise, opening: notes.opening, twists: notes.twists.map(t => t.text),
    themes: story.themes, ends: story.endings.map(e => e.title),
  };
}

let done: IndexEntry | null = null;
if (rebuild) {
  index = [];
  const next: IndexEntry[] = [];
  let bad = 0;
  for (const f of findStories()) { const e = entry(f); if (e) { next.push(e); index = next; } else bad++; }
  index = next;
  console.log(`index rebuilt: ${next.length} stories, ${bad} not finished`);
} else {
  const f = describeDir(arg ?? '');
  if (!f) { console.error('usage: tools/finish.sh content/stories/cNN/rNN-slug'); process.exit(2); }
  done = entry(f);
  if (!done) process.exit(1);
  const alike = against(f).filter(p => p.bad.length);
  if (alike.length) {
    for (const p of alike) console.log(`TOO ALIKE ${p.b}: ${p.bad.join('; ')}. Change the plot or the wording.`);
    process.exit(1);
  }
  index = index.filter(e => e.id !== done!.id).concat(done).sort((a, b) => a.id.localeCompare(b.id));
}

writeFileSync(INDEX, `[\n${index.map(e => JSON.stringify(e)).join(',\n')}\n]\n`);

const words = index.reduce((a, e) => a + e.words, 0);
const perCat = CATEGORIES.map((_, c) => index.filter(e => Number(e.id.slice(1, 3)) === c));
const md: string[] = [
  '# Progress', '',
  'Written by `tools/finish.sh` after every story. A new session can resume from here.', '',
  `- Finished stories: **${index.length}** (goal 1,000)`,
  `- Words in finished stories: **${words.toLocaleString('en-US')}** (counted by \`tools/validate.ts\`, player-visible text only)`,
  `- Shortest story: ${index.length ? Math.min(...index.map(e => e.words)).toLocaleString('en-US') : 0} words. Longest: ${index.length ? Math.max(...index.map(e => e.words)).toLocaleString('en-US') : 0} words.`,
  '', readFileSync(join(ROOT, 'docs', 'NOTES.md'), 'utf8').trim(),
  '', '## Instructions of the player from 24 December', '',
  '- The first round was far too mild. From round 2 on every chapter puts her on display and it costs her something: rules in chapters 4 and 5 of the guide, checked by the validator. Hard limits unchanged. Round 1 gets sharpened later.',
  '- All drawn art is deleted, none is ever made again. Only existing 3D, cartoon or anime pictures from the internet may be used, never photographs (`DECISIONS.md`, 12). Stories come first.',
  '', '## How to resume', '',
  '1. Read `docs/WRITING_GUIDE.md`. Premises that are not written yet are in `content/seeds/`.',
  '2. The next story is the lowest round that is missing in the table below.',
  '3. Write it, then run `bash tools/finish.sh content/stories/cNN/rNN-slug`. It validates, compares, indexes, commits and pushes.',
  '4. Releases wait until the owner asks for them (`npm run apk`, then commit `release/`).', '',
  '## Stories per category', '', '| # | Category | Theme | Stories | Words | Rounds done |', '|---|---|---|---|---|---|',
  ...CATEGORIES.map((n, c) => (c ? `| ${c} | ${n} | ${themeOf(c)} | ${perCat[c].length} | ${perCat[c].reduce((a, e) => a + e.words, 0).toLocaleString('en-US')} | ${perCat[c].map(e => e.id.slice(4)).join(' ') || '-'} |` : '')).filter(Boolean),
  '',
];
writeFileSync(join(ROOT, 'PROGRESS.md'), md.join('\n'));

const lib: string[] = ['# Index of plots, openings, twists and endings', '', 'Generated. Check it before planning a story.', ''];
for (let c = 1; c < CATEGORIES.length; c++) {
  if (!perCat[c].length) continue;
  lib.push(`## ${c}. ${CATEGORIES[c]}`, '');
  for (const e of perCat[c]) lib.push(`**${e.id} ${e.title}** (${e.words} words). ${e.premise} *Opens:* ${e.opening} *Twists:* ${e.twists.join(' / ')} *Endings:* ${e.ends.join(', ')}.`, '');
}
writeFileSync(join(ROOT, 'content', 'INDEX.md'), lib.join('\n'));
if (done) console.log(`FINISHED ${done.id} "${done.title}"  ${done.words} words, ${done.choices} choices, ${done.endings} endings. Library: ${index.length} stories, ${words} words.`);
