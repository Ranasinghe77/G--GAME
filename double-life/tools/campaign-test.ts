// Plays Secret Mode: node tools/campaign-test.ts [chapters=365] [players=12]
// Every player goes through the same director and runtime as the app. The state is thrown away and restored from its
// saved form after every part, as if the app had been closed. Looks for crashes, dead ends, broken text, unknown people
// and places, and for repetition.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLACES } from '../src/art/places.ts';
import * as D from '../src/campaign/director.ts';
import { parseStory } from '../src/engine/parse.ts';
import { Run } from '../src/engine/runtime.ts';
import type { MeterId, Story, Theme, Value } from '../src/engine/types.ts';
import { METERS } from '../src/engine/types.ts';
import { findStories, loadStory, ROOT } from './lib.ts';
import { readIndex } from './validate.ts';

const GOAL = Number(process.argv[2] ?? 365), PLAYERS = Number(process.argv[3] ?? 12);
const camp = join(ROOT, 'content', 'campaign');
const file = (name: string) => ({ name, text: readFileSync(join(camp, name), 'utf8') });
const parsed = parseStory('c00r00', file('story.txt'), [], file('echo.txt'));
const problems = new Set<string>(parsed.problems.map(p => `campaign ${p.at}: ${p.msg}`));
const frame = parsed.story;
const done = new Set(readIndex().map(e => e.id));
const stories = new Map<string, Story>();
for (const f of findStories()) if (done.has(f.id)) stories.set(f.id, loadStory(f).story);
const cards = [...stories.values()].map(s => ({ id: s.id, cat: s.cat, themes: s.themes, endings: s.endings.map(e => [e.id, e.title, e.kind, e.hidden ? 1 : 0, e.text] as [string, string, string, number, string]), echoes: s.echoes }));
const frameScenes = frame.echoes.filter(([l]) => !l.startsWith('_'));
const places = new Set(Object.keys(PLACES));
const titles = new Set(frame.routes.map(r => r.id));
for (const [l] of frameScenes) if (!titles.has(l)) problems.add(`frame scene ${l} has no title`);
for (const r of frame.routes) if (!frame.nodes[r.id]) problems.add(`title for a frame scene that does not exist: ${r.id}`);

let words = 0, choices = 0, echoesShown = 0;
const scenesSeen = new Set<string>(), livesSeen = new Set<string>();
interface Log { chapters: number; lives: string[]; scenes: string[]; echoes: string[] }

function play(player: number, themes: Record<Theme, boolean>): Log {
  let seed = 1000 + player * 7919;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const w: D.World = { cards, frame: frameScenes, themes };
  let c = D.begin(player * 31 + 5, w);
  const log: Log = { chapters: 0, lives: [], scenes: [], echoes: [] };
  let run: Run | null = null, story: Story = frame, before = {} as Record<MeterId, number>, hook: Record<string, Value> = {};
  const say = (where: string, t: string) => {
    if (!t || !t.trim()) problems.add(`${where}: empty text`);
    if (/undefined|NaN|\[object|[{}]|\s\|\s/.test(t)) problems.add(`${where}: broken text "${t.slice(0, 80)}"`);
    words += t.split(/\s+/).length;
  };
  const start = () => {
    const p = c.now;
    if (p.k === 'frame') {
      story = frame; log.scenes.push(p.at); scenesSeen.add(p.at);
      run = new Run(story, { name: 'Vesna', seed: c.seed, run: D.season(c) + 1, at: p.at, vars: { ...D.frameVars(c), ...D.startVars(c, story.meters, c.frame) } });
    } else if (p.k === 'hook') {
      story = stories.get(p.id)!; hook = {};
      if (!story.hook) problems.add(`${p.id}: no hook`);
      run = new Run(story, { name: 'Vesna', seed: 7 + c.lives, run: p.run, at: story.hook || 'hook', vars: D.startVars(c, story.meters, {}) });
    } else if (p.k === 'life') {
      story = stories.get(p.id)!; log.lives.push(p.id); livesSeen.add(p.id);
      run = new Run(story, { name: 'Vesna', seed: 7 + c.lives, run: p.run, vars: D.startVars(c, story.meters, hook) });
    } else {
      const life = c.past[p.past]; story = stories.get(p.id)!; echoesShown++; log.echoes.push(`${p.id}:${p.at}:${life.n}`);
      before = { ...c.meters }; for (const m of METERS) before[m] = Number(c.held?.v[m] ?? c.meters[m]);
      run = new Run(story, { name: 'Vesna', seed: 11 + c.n, run: Number(life.vars.run ?? 1), at: p.at, vars: { ...life.vars, ...before, secret: 1 } });
    }
  };
  start();
  let guard = 0, inPart = 0, textInPart = 0;
  while (c.n < GOAL && guard++ < GOAL * 600) {
    const r: Run = run!;
    const where = `player ${player} ch ${c.n} ${c.now.k} ${'id' in c.now ? c.now.id : ''}${'at' in c.now ? ` ${c.now.at}` : ''}`;
    if (inPart++ > 4000) { problems.add(`${where}: never ends`); break; }
    const b = r.next();
    if (b.k === 'chapter') {
      if (c.now.k === 'life') {
        c.n++;
        if (b.count > 1) {
          const p = D.interruption(c, w);
          if (p) { r.s.q.unshift(b); c.n--; D.interrupt(c, p, r.snapshot()); inPart = 0; textInPart = 0; start(); continue; }
        }
      }
      const ch = story.chapters[b.i]; if (!places.has(ch.bg)) problems.add(`${where}: unknown place ${ch.bg}`);
    } else if (b.k === 'text' || b.k === 'act' || b.k === 'in' || b.k === 'out') { say(where, b.t); textInPart++; }
    else if (b.k === 'say') { say(where, b.t); textInPart++; if (b.who !== 'me' && !story.cast.some(x => x.id === b.who)) problems.add(`${where}: unknown speaker ${b.who}`); }
    else if (b.k === 'bg') { if (!places.has(b.id)) problems.add(`${where}: unknown place ${b.id}`); }
    else if (b.k === 'show') { for (const [who] of b.list) if (who !== 'me' && !story.cast.some(x => x.id === who)) problems.add(`${where}: unknown person ${who}`); }
    else if (b.k === 'choice') {
      choices++; for (const o of b.opts) say(where, o.t);
      if (b.opts.length < 3 || b.opts.length > 4) problems.add(`${where}: ${b.opts.length} replies`);
      const taste = player % 4; r.choose(b.opts[taste === 0 ? 0 : taste === 1 ? b.opts.length - 1 : Math.floor(rnd() * b.opts.length)].i);
    } else if (b.k === 'end') {
      if (!textInPart) problems.add(`${where}: a part without any text`);
      const p = c.now;
      for (const m of METERS) { const x = Number(r.s.v[m]); if (!(x >= 0 && x <= 100)) problems.add(`${where}: meter ${m} is ${r.s.v[m]}`); }
      if (p.k === 'echo') {
        const held = D.resume(c, before, r.s.v); story = stories.get((c.now as { id: string }).id)!;
        run = new Run(story, { name: 'Vesna', seed: held.seed, run: held.run }, held); inPart = 0; textInPart = 1; continue;
      }
      if (p.k === 'hook') hook = D.carried(r.s.v);
      if (p.k === 'life' && !story.endings.some(e => e.id === b.id)) problems.add(`${where}: unknown ending ${b.id}`);
      D.settle(c, r.s.v, w); D.forward(c, w);
      const text = JSON.stringify(c); if (text.length > 400000) problems.add(`save grows to ${text.length} characters`);
      c = JSON.parse(text) as D.CampaignState; inPart = 0; textInPart = 0; start();
    }
  }
  if (c.n < GOAL) problems.add(`player ${player} stopped at chapter ${c.n}`);
  log.chapters = c.n;
  return log;
}

const near = (list: string[]) => { let min = Infinity; const at = new Map<string, number>(); list.forEach((x, i) => { if (at.has(x)) min = Math.min(min, i - at.get(x)!); at.set(x, i); }); return min; };
const all: Record<Theme, boolean> = { exhibitionism: true, dares: true, blackmail: true };
const logs: Log[] = [];
for (let p = 0; p < PLAYERS; p++) logs.push(play(p, p < PLAYERS - 3 ? all : { ...all, [(['exhibitionism', 'dares', 'blackmail'] as Theme[])[p - PLAYERS + 3]]: false }));
const full = logs.slice(0, Math.max(1, PLAYERS - 3));
console.log(`${PLAYERS} players x ${GOAL} chapters, ${stories.size} stories, ${words.toLocaleString('en')} words shown, ${choices} choices, ${echoesShown} messages from old stories`);
console.log(`stories started per player ${Math.min(...full.map(l => l.lives.length))} to ${Math.max(...full.map(l => l.lives.length))}; a story comes back after ${Math.min(...full.map(l => near(l.lives)))} others at the earliest`);
console.log(`frame scenes per player ${Math.min(...full.map(l => l.scenes.length))} to ${Math.max(...full.map(l => l.scenes.length))}; a frame scene comes back after ${Math.min(...full.map(l => near(l.scenes)))} others at the earliest`);
console.log(`the same old message twice: ${full.filter(l => near(l.echoes) !== Infinity).length} players`);
const never = frameScenes.map(([l]) => l).filter(l => !scenesSeen.has(l));
console.log(`frame scenes seen by somebody ${scenesSeen.size} of ${frameScenes.length}${never.length ? `, never: ${never.join(' ')}` : ''}; stories ${livesSeen.size} of ${stories.size}`);
for (const l of full) {
  if (near(l.lives) < Math.min(stories.size - 1, 6)) problems.add(`a story repeats after only ${near(l.lives)} others`);
  if (near(l.scenes) < 20) problems.add(`a frame scene repeats after only ${near(l.scenes)} others`);
}
for (const p of [...problems].slice(0, 30)) console.log(' -', p);
console.log(problems.size ? `FAILED: ${problems.size} problems` : 'PASS');
process.exit(problems.size ? 1 : 0);
