// Compiles every finished story into a small compressed pack for the app.
//   public/packs/index.bin     library list
//   public/packs/<id>.bin      one story
//   public/packs/campaign.bin  the Secret Mode frame
import { deflateSync } from 'fflate';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hash32, parseStory } from '../src/engine/parse.ts';
import type { Story } from '../src/engine/types.ts';
import { findStories, loadStory, ROOT } from './lib.ts';
import { readIndex } from './validate.ts';

const OUT = join(ROOT, 'public', 'packs');
mkdirSync(OUT, { recursive: true });
const pack = (name: string, data: unknown) => {
  const z = deflateSync(new TextEncoder().encode(JSON.stringify(data)), { level: 9 });
  writeFileSync(join(OUT, `${name}.bin`), z);
  return z.length;
};

const finished = new Map(readIndex().map(e => [e.id, e]));
const keep = new Set(['index.bin', 'campaign.bin']);
const list: unknown[] = [];
let bytes = 0, words = 0;
for (const f of findStories()) {
  const e = finished.get(f.id);
  if (!e) continue; // unfinished stories never ship
  const { story, problems } = loadStory(f);
  if (problems.length) throw new Error(`${f.id} no longer parses: ${problems[0].at} ${problems[0].msg}`);
  const lean: Story = { ...story, cast: story.cast.map(({ motive: _m, secret: _s, ...c }) => c) };
  const v = hash32(JSON.stringify(lean)).toString(36);
  bytes += pack(f.id, { ...lean, v });
  keep.add(`${f.id}.bin`);
  words += e.words;
  const c0 = story.chapters[0];
  list.push({
    id: story.id, v, cat: story.cat, title: story.title, tagline: story.tagline, themes: story.themes, mood: story.mood, setting: story.setting,
    words: e.words, bg: c0.bg, show: c0.show,
    cast: story.cast.filter(c => c.art !== '-').map(c => [c.id, c.name, c.art, c.outfit, c.role]),
    endings: story.endings.map(x => [x.id, x.title, x.kind, x.hidden ? 1 : 0, x.text]),
    routes: story.routes.map(r => [r.id, r.title, r.text]),
    clues: story.clues.length, chapters: story.chapters.length,
    echoes: story.echoes,
  });
}
bytes += pack('index', { words, stories: list });

const camp = join(ROOT, 'content', 'campaign');
if (existsSync(join(camp, 'story.txt'))) {
  const read = (n: string) => ({ name: n, text: readFileSync(join(camp, n), 'utf8') });
  const files = readdirSync(camp).filter(n => /^\d+[a-z0-9_-]*\.txt$/.test(n)).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  const { story, problems } = parseStory('c00r00', read('story.txt'), files.map(read));
  if (problems.length) throw new Error(`campaign: ${problems[0].at} ${problems[0].msg}`);
  bytes += pack('campaign', { ...story, cast: story.cast.map(({ motive: _m, secret: _s, ...c }) => c) });
}
for (const n of readdirSync(OUT)) if (!keep.has(n) && statSync(join(OUT, n)).isFile()) rmSync(join(OUT, n));
console.log(`packed ${list.length} stories, ${words} words, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
if (bytes > 88 * 1024 * 1024) { console.error('the library no longer fits into one APK under 95 MB: split it into volumes'); process.exit(1); }
