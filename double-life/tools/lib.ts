// Shared helpers for the story tools.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseStory, type ParseResult, type SourceFile } from '../src/engine/parse.ts';
import type { Op, Story } from '../src/engine/types.ts';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const STORIES = join(ROOT, 'content', 'stories');

export const CATEGORIES: string[] = [
  '', 'Open curtains', 'Hotel balconies', 'Rooftop nights', 'Daring dresses', 'Glass elevators',
  'The watcher across the street', 'Midnight swims', 'Modelling for an artist', 'Private photo shoots', 'Burlesque nights',
  'Masked balls', 'A secret online persona', 'A private show for one',
  'Anonymous dares by text', 'Secret dare clubs', 'Truth or dare', "A stranger's challenge at a bar", 'Dares between rivals',
  'Lost bets', 'Casino forfeits', 'Dares against the clock', 'Party dares', 'Swapped identities',
  "Sneaking in where she shouldn't be", "Couples' dares", 'Double or nothing',
  '"I know what you did"', 'Someone saw her', 'The lost phone', 'Her secret persona discovered', 'A blackmailer she trusts',
  'A blackmailer she wants', 'A rival with a secret', 'The perfect bluff', 'Turning the tables', 'Two blackmailers',
  'Blackmailing the blackmailer', 'Setting a trap', 'The secret deal', 'The unmasking',
];
export const themeOf = (cat: number) => (cat <= 13 ? 'exhibitionism' : cat <= 26 ? 'dares' : 'blackmail');

export interface Found { id: string; dir: string; slug: string }

/** content/stories/c02/r01-eleventh-floor  ->  c02r01 */
export function describeDir(dir: string): Found | null {
  const d = resolve(dir);
  const m = /c(\d\d)[\\/]r(\d\d)-([a-z0-9-]+)$/.exec(d);
  return m ? { id: `c${m[1]}r${m[2]}`, dir: d, slug: m[3] } : null;
}

export function findStories(): Found[] {
  const out: Found[] = [];
  if (!existsSync(STORIES)) return out;
  for (const c of readdirSync(STORIES).sort()) {
    const cd = join(STORIES, c);
    if (!/^c\d\d$/.test(c) || !statSync(cd).isDirectory()) continue;
    for (const r of readdirSync(cd).sort()) {
      const f = describeDir(join(cd, r));
      if (f && existsSync(join(f.dir, 'story.txt'))) out.push(f);
    }
  }
  return out;
}

const read = (dir: string, name: string): SourceFile => ({ name, text: readFileSync(join(dir, name), 'utf8') });

export function loadStory(f: Found): ParseResult & { files: string[] } {
  const names = readdirSync(f.dir).filter(n => /^\d+[a-z0-9_-]*\.txt$/.test(n));
  names.sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
  const echo = existsSync(join(f.dir, 'echo.txt')) ? read(f.dir, 'echo.txt') : undefined;
  return { ...parseStory(f.id, read(f.dir, 'story.txt'), names.map(n => read(f.dir, n)), echo), files: names };
}

/** All words a player can see in a line, across every inline variant. */
export function plain(t: string): string {
  return t
    .replace(/\{name\}/g, 'Name')
    .replace(/\{\s*(?:not\s+)?[A-Za-z_][^{}?|]*\?/g, ' ')
    .replace(/\{~/g, ' ')
    .replace(/[{}|*_]/g, ' ');
}
export function countWords(t: string): number {
  const m = plain(t).match(/[A-Za-z0-9À-ɏ€$£%]+(?:['’.,:-][A-Za-z0-9À-ɏ]+)*/g);
  return m ? m.length : 0;
}

export function opText(op: Op): string {
  switch (op[0]) {
    case 'n': case 'o': return op[1];
    case 'i': return op[2];
    case 'd': return op[3];
    case 'q': return op[1];
    default: return '';
  }
}

/** Visits every op below a block, with nested reply bodies and {if} branches. */
export function walk(story: Story, block: number, visit: (op: Op, block: number, i: number) => void) {
  story.blocks[block].forEach((op, i) => {
    visit(op, block, i);
    if (op[0] === 'q') op[3].forEach(o => walk(story, o.b, visit));
    if (op[0] === 'f') op[1].forEach(([, b]) => walk(story, b, visit));
  });
}

export function wordsBelow(story: Story, block: number): number {
  let n = 0;
  walk(story, block, op => {
    n += countWords(opText(op));
    if (op[0] === 'q') for (const o of op[3]) n += countWords(o.t);
  });
  return n;
}

export const storyWords = (story: Story): number =>
  Object.values(story.nodes).filter(n => n[1] >= 0).reduce((a, n) => a + wordsBelow(story, n[0]), 0);

export function nameOfDir(d: string) { return basename(d); }

/** Small deterministic random generator. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
