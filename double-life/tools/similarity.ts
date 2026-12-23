// Finds stories that are too alike: shared wording, shared vocabulary, shared plot notes, shared openings.
//   node tools/similarity.ts --all             every pair
//   node tools/similarity.ts <story folder>    one story against the rest
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hash32 } from '../src/engine/parse.ts';
import { describeDir, findStories, loadStory, opText, plain, ROOT, walk, type Found } from './lib.ts';

interface Print { id: string; stamp: string; title: string; grams: number[]; terms: Record<string, number>; plot: string[]; open: string[] }
const CACHE = join(ROOT, '.cache');

const STOP = new Set(('the a an and or but if then than that this these those of in on at to for from by with without into onto over under up down out off as is are was were be been being am do does did done has have had having it its he him his she her hers you your yours i me my we us our they them their there here what who whom whose which when where why how not no yes so too very can could will would shall should may might must just only even still again more most some any all both each few other another one two three four five six seven eight nine ten first last own same s t d ll re ve m don doesn didn isn aren wasn weren won wouldn couldn shouldn hasn haven hadn about after before between while during like back get got go goes going gone come comes came say says said look looks looked know knows make makes made take takes took see sees saw think thinks thing things way time name').split(' '));

const tokens = (t: string) => plain(t).toLowerCase().replace(/[’']/g, "'").match(/[a-zà-ɏ']+/g) ?? [];

export function print(f: Found): Print {
  const file = join(CACHE, `${f.id}.json`);
  const { story, notes, files } = loadStory(f);
  const stamp = files.concat('story.txt').map(n => Math.round(statSync(join(f.dir, n)).mtimeMs)).join('-');
  if (existsSync(file)) {
    const old = JSON.parse(readFileSync(file, 'utf8')) as Print;
    if (old.stamp === stamp) return old;
  }
  const names = new Set(story.cast.flatMap(c => c.name.toLowerCase().split(/[^a-zà-ɏ]+/)).concat(story.cast.map(c => c.id)));
  const grams = new Set<number>(), tf: Record<string, number> = {};
  const open: string[] = [];
  for (const [label, [b, chap]] of Object.entries(story.nodes)) {
    if (chap < 0) continue;
    walk(story, b, op => {
      const parts = [opText(op)];
      if (op[0] === 'q') for (const o of op[3]) parts.push(o.t);
      for (const p of parts) {
        const w = tokens(p);
        if (label === story.start && open.length < 60) open.push(...w);
        for (let i = 0; i + 7 <= w.length; i++) { const h = hash32(w.slice(i, i + 7).join(' ')); if (h % 4 === 0) grams.add(h); }
        for (const x of w) if (x.length > 3 && !STOP.has(x) && !names.has(x)) tf[x] = (tf[x] ?? 0) + 1;
      }
    });
  }
  const terms: Record<string, number> = {};
  for (const [k, n] of Object.entries(tf).sort((a, b) => b[1] - a[1]).slice(0, 400)) terms[k] = n;
  const plotText = [notes.premise, notes.opening, ...notes.twists.map(t => t.text)].join(' ');
  const plot = [...new Set(tokens(plotText).filter(x => x.length > 3 && !STOP.has(x) && !names.has(x)))];
  const p: Print = { id: f.id, stamp, title: story.title, grams: [...grams], terms, plot, open: open.slice(0, 60) };
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(p));
  return p;
}

export interface Pair { a: string; b: string; phrases: number; words: number; plot: number; open: number; bad: string[] }

export function idfOf(all: Print[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const p of all) for (const k of Object.keys(p.terms)) df.set(k, (df.get(k) ?? 0) + 1);
  const n = all.length;
  return new Map([...df].map(([k, d]) => [k, Math.log((n + 1) / (d + 0.5))]));
}

const norm = new WeakMap<Print, number>();
function cos(a: Print, b: Print, idf: Map<string, number>): number {
  const w = (n: number, k: string) => (1 + Math.log(n)) * Math.max(0, idf.get(k) ?? 1);
  const len = (p: Print) => {
    let v = norm.get(p);
    if (v === undefined) { v = Math.sqrt(Object.entries(p.terms).reduce((s, [k, n]) => s + w(n, k) ** 2, 0)); norm.set(p, v); }
    return v;
  };
  let dot = 0;
  for (const [k, n] of Object.entries(a.terms)) if (b.terms[k]) dot += w(n, k) * w(b.terms[k], k);
  return dot / (len(a) * len(b) || 1);
}
const jac = (a: string[], b: string[]) => {
  const B = new Set(b), A = new Set(a);
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return n / (A.size + B.size - n || 1);
};

export function compare(a: Print, b: Print, idf: Map<string, number>, few: boolean): Pair {
  const set = new Set(b.grams);
  let phrases = 0;
  for (const g of a.grams) if (set.has(g)) phrases++;
  const r: Pair = { a: a.id, b: b.id, phrases, words: cos(a, b, idf), plot: jac(a.plot, b.plot), open: jac(a.open.filter(x => !STOP.has(x)), b.open.filter(x => !STOP.has(x))), bad: [] };
  if (phrases > 12) r.bad.push(`${phrases * 4} shared 7-word phrases (roughly)`);
  if (!few && r.words > 0.5) r.bad.push(`vocabulary ${(r.words * 100).toFixed(0)}% alike`);
  if (r.plot > 0.34) r.bad.push(`plot notes ${(r.plot * 100).toFixed(0)}% alike`);
  if (r.open > 0.4) r.bad.push(`openings ${(r.open * 100).toFixed(0)}% alike`);
  return r;
}

export function against(f: Found): Pair[] {
  const all = findStories().map(print);
  const me = all.find(p => p.id === f.id)!;
  const idf = idfOf(all);
  return all.filter(p => p.id !== f.id).map(p => compare(me, p, idf, all.length < 12)).sort((x, y) => y.bad.length - x.bad.length || y.words - x.words);
}

if (process.argv[1]?.endsWith('similarity.ts')) {
  const arg = process.argv[2];
  if (arg && arg !== '--all') {
    const f = describeDir(arg);
    if (!f) { console.error('bad folder'); process.exit(2); }
    const r = against(f);
    for (const p of r.slice(0, 5)) console.log(`${p.b}  phrases ${p.phrases}  words ${p.words.toFixed(2)}  plot ${p.plot.toFixed(2)}  opening ${p.open.toFixed(2)}  ${p.bad.length ? 'TOO ALIKE: ' + p.bad.join('; ') : ''}`);
    process.exit(r.some(p => p.bad.length) ? 1 : 0);
  }
  const all = findStories().map(print), idf = idfOf(all), pairs: Pair[] = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) pairs.push(compare(all[i], all[j], idf, all.length < 12));
  pairs.sort((x, y) => y.words - x.words);
  const bad = pairs.filter(p => p.bad.length);
  for (const p of (bad.length ? bad : pairs.slice(0, 8))) console.log(`${p.a} ~ ${p.b}  phrases ${p.phrases}  words ${p.words.toFixed(2)}  plot ${p.plot.toFixed(2)}  opening ${p.open.toFixed(2)}  ${p.bad.join('; ')}`);
  console.log(`${all.length} stories, ${pairs.length} pairs, ${bad.length} too alike`);
  process.exit(bad.length ? 1 : 0);
}
