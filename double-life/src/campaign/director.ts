// Secret Mode: decides what happens next. It links whole stories into one endless campaign,
// lets people from finished stories write again, and runs the story of the Ledger in between.
// No story text and no interface here, so that the test bot can play it without a phone.
import { test } from '../engine/expr.ts';
import { hash32 } from '../engine/parse.ts';
import type { RunState } from '../engine/runtime.ts';
import { METERS } from '../engine/types.ts';
import type { MeterId, Theme, Value } from '../engine/types.ts';

export type Part =
  | { k: 'frame'; at: string }
  | { k: 'hook'; id: string; run: number }
  | { k: 'life'; id: string; run: number }
  | { k: 'echo'; id: string; at: string; past: number };

export interface PastLife { id: string; end: string; kind: string; n: number; vars: Record<string, Value>; used: string[] }

export interface CampaignState {
  seed: number;
  /** chapters finished so far */
  n: number;
  /** stories finished so far */
  lives: number;
  meters: Record<MeterId, number>;
  /** what the story of the Ledger remembers */
  frame: Record<string, Value>;
  past: PastLife[];
  seen: Record<string, number>;
  /** frame scene -> life number when it was last shown */
  used: Record<string, number>;
  /** the chapter that waits while somebody from an old story interrupts */
  held: RunState | null;
  plan: Part[];
  now: Part;
  /** chapter number of the last interruption */
  cut: number;
}

export interface CampaignCard { id: string; cat: number; themes: Theme[]; endings: [string, string, string, number, string][]; echoes: [string, string][] }
export interface World { cards: CampaignCard[]; frame: [string, string][]; themes: Record<Theme, boolean> }

/** stories in one season of the Ledger */
export const SEASON = 8;
const KEEP = 24;

const rnd = (c: CampaignState, salt: string) => (hash32(`${c.seed}|${c.n}|${c.lives}|${salt}`) % 100000) / 100000;
const arcs = (w: World) => w.frame.filter(([l]) => /^a\d+_open$/.test(l)).length;
export const season = (c: CampaignState) => Math.floor(c.lives / SEASON);

export function frameVars(c: CampaignState): Record<string, Value> {
  const last = c.past[c.past.length - 1];
  return { ...c.frame, ...c.meters, last: last?.kind ?? 'none', lives: c.lives, season: season(c) + 1 };
}

function pickFrame(c: CampaignState, w: World): string | null {
  const vars = frameVars(c);
  const list = w.frame.filter(([l, cond]) => l.startsWith('p_') && (!cond || test(cond, vars)));
  if (!list.length) return null;
  const age = (l: string) => (c.used[l] === undefined ? 1000 : c.lives - c.used[l]);
  // a scene with a fitting condition goes first, the one that was seen longest ago wins
  return list.map(([l, cond]) => ({ l, s: age(l) + (cond ? 8 : 0) + rnd(c, l) * 9 })).sort((a, b) => b.s - a.s)[0].l;
}

export function pickLife(c: CampaignState, w: World): { id: string; run: number } | null {
  const open = w.cards.filter(s => s.themes.every(t => w.themes[t]));
  if (!open.length) return null;
  const least = Math.min(...open.map(s => c.seen[s.id] ?? 0));
  const m = c.meters;
  const want: Theme = m.exposure >= 55 ? 'blackmail' : m.thrill >= 60 ? 'dares' : 'exhibitionism';
  const byId = new Map(w.cards.map(s => [s.id, s]));
  const recent = c.past.slice(-6).map(p => byId.get(p.id)?.cat);
  const lastTheme = byId.get(c.past[c.past.length - 1]?.id ?? '')?.themes[0];
  const lately = new Set(c.past.slice(-Math.min(12, open.length - 1)).map(p => p.id));
  const best = open.map(s => ({
    s,
    v: rnd(c, s.id) - ((c.seen[s.id] ?? 0) - least) * 3 - (lately.has(s.id) ? 6 : 0) - (recent.includes(s.cat) ? 1.5 : 0)
      - (s.themes[0] === lastTheme ? 0.7 : 0) + (s.themes[0] === want ? 0.35 : 0),
  })).sort((a, b) => b.v - a.v)[0].s;
  return { id: best.id, run: (c.seen[best.id] ?? 0) + 1 };
}

function refill(c: CampaignState, w: World) {
  const plan: Part[] = [];
  const total = Math.max(1, arcs(w)), step = c.lives % SEASON;
  const has = (l: string) => w.frame.some(([x]) => x === l);
  const add = (l: string | null) => { if (l && has(l)) plan.push({ k: 'frame', at: l }); };
  const arc = (season(c) % total) + 1;
  if (step === 0) {
    if (c.lives > 0) add(`a${((season(c) - 1) % total) + 1}_close`);
    add(`a${arc}_open`);
  } else if (step % 2 === 0) add(`a${arc}_${step / 2}`);
  else add(pickFrame(c, w));
  const life = pickLife(c, w);
  if (life) { plan.push({ k: 'hook', ...life }, { k: 'life', ...life }); }
  c.plan = plan;
}

export function begin(seed: number, w: World): CampaignState {
  const c: CampaignState = {
    seed, n: 0, lives: 0, meters: { thrill: 20, exposure: 10, reputation: 60, leverage: 10 }, frame: {}, past: [], seen: {}, used: {},
    held: null, plan: [], now: { k: 'frame', at: 'a1_open' }, cut: 0,
  };
  return forward(c, w);
}

/** Moves on to the next part. Changes and returns the state. */
export function forward(c: CampaignState, w: World): CampaignState {
  if (!c.plan.length) refill(c, w);
  const p = c.plan.shift();
  if (!p) throw new Error('Secret Mode has nothing left to show');
  c.now = p;
  if (p.k === 'frame') { c.used[p.at] = c.lives; c.n++; }
  return c;
}

/** between two stories every meter drifts back towards its middle: factor, plus */
const COOL: Record<MeterId, [number, number]> = { thrill: [0.75, 8], exposure: [0.7, 4], reputation: [0.65, 18], leverage: [0.7, 7] };
const AFTER: Record<string, Partial<Record<MeterId, number>>> = {
  ruin: { reputation: -30, leverage: -18, exposure: 18 }, escape: { reputation: -10, exposure: 6 }, triumph: { reputation: 8, leverage: 4 }, power: { leverage: 10, reputation: -4 },
  freedom: { exposure: -8, thrill: 4 }, romance: { thrill: 6, reputation: 3 }, bittersweet: { reputation: 3 }, mystery: { leverage: 5, exposure: 5 },
};

const keepMeters = (c: CampaignState, v: Record<string, Value>) => { for (const m of METERS) c.meters[m] = Math.round(Number(v[m] ?? c.meters[m])); };

/** The values a part starts with. */
export function startVars(c: CampaignState, storyMeters: Record<MeterId, number>, carry: Record<string, Value>): Record<string, Value> {
  const out: Record<string, Value> = { ...carry, secret: 1 };
  if (c.now.k === 'life') for (const m of METERS) out[m] = Math.round(c.meters[m] * 0.45 + storyMeters[m] * 0.55);
  else for (const m of METERS) out[m] = c.meters[m];
  return out;
}

/** Flags of the hook that travel into the story itself. */
export function carried(v: Record<string, Value>): Record<string, Value> {
  const out: Record<string, Value> = {};
  for (const [k, x] of Object.entries(v)) if (!METERS.includes(k as MeterId) && k !== 'run' && k !== 'end') out[k] = x;
  return out;
}

/** A part is over: remember what it left behind. */
export function settle(c: CampaignState, v: Record<string, Value>, w: World) {
  keepMeters(c, v);
  const p = c.now;
  if (p.k === 'frame') { c.frame = carried(v); delete c.frame.last; delete c.frame.lives; delete c.frame.season; delete c.frame.secret; }
  if (p.k === 'life') {
    const end = String(v.end ?? '');
    const kind = w.cards.find(s => s.id === p.id)?.endings.find(e => e[0] === end)?.[2] ?? 'mystery';
    c.past.push({ id: p.id, end, kind, n: c.n, vars: { ...v }, used: [] });
    if (c.past.length > KEEP) c.past.splice(0, c.past.length - KEEP);
    c.seen[p.id] = (c.seen[p.id] ?? 0) + 1;
    c.lives++;
    // the night cools down a little between two stories, and how the last one ended follows her into the next
    for (const m of METERS) c.meters[m] = Math.max(0, Math.min(100, Math.round(c.meters[m] * COOL[m][0] + COOL[m][1] + (AFTER[kind]?.[m] ?? 0))));
  }
}

/** Between two chapters somebody from an old story may write. */
export function interruption(c: CampaignState, w: World): Extract<Part, { k: 'echo' }> | null {
  if (c.now.k !== 'life' || c.n - c.cut < 2) return null;
  const here = c.now.id;
  const byId = new Map(w.cards.map(s => [s.id, s]));
  const list: { p: Extract<Part, { k: 'echo' }>; s: number }[] = [];
  c.past.forEach((life, i) => {
    if (life.id === here) return;
    const s = byId.get(life.id);
    if (!s || !s.themes.every(t => w.themes[t])) return;
    for (const [at, cond] of s.echoes) {
      if (life.used.includes(at) || (cond && !test(cond, life.vars))) continue;
      list.push({ p: { k: 'echo', id: life.id, at, past: i }, s: rnd(c, life.id + at) + Math.min(6, c.past.length - i) * 0.08 - life.used.length * 0.25 });
    }
  });
  if (!list.length || rnd(c, 'cut') > 0.62) return null;
  return list.sort((a, b) => b.s - a.s)[0].p;
}

/** Starts the interruption: the running chapter waits in `held`. */
export function interrupt(c: CampaignState, p: Extract<Part, { k: 'echo' }>, held: RunState) {
  c.held = held;
  c.plan.unshift(c.now);
  c.now = p;
  c.cut = c.n;
  c.past[p.past].used.push(p.at);
}

/** The interruption is over. What it did to the meters follows her back into the chapter. */
export function resume(c: CampaignState, before: Record<MeterId, number>, v: Record<string, Value>): RunState {
  const held = c.held!;
  for (const m of METERS) {
    const d = Number(v[m] ?? 0) - before[m];
    held.v[m] = Math.max(0, Math.min(100, Number(held.v[m] ?? 0) + d));
  }
  const life = c.now.k === 'echo' ? c.past[c.now.past] : undefined;
  if (life) for (const [k, x] of Object.entries(v)) if (!METERS.includes(k as MeterId) && k !== 'end') life.vars[k] = x;
  c.held = null;
  c.now = c.plan.shift()!;
  return held;
}
