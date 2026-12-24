// Plays a compiled story one beat at a time. Deterministic: the same seed, run
// number and choices always give the same text, so a save is a small snapshot.
import { test } from './expr.ts';
import { hash32 } from './parse.ts';
import { METERS } from './types.ts';
import type { Fx, MeterId, Op, Opt, Story, Value } from './types.ts';

export type Beat =
  | { k: 'chapter'; i: number; count: number }
  | { k: 'text'; t: string }
  | { k: 'say'; who: string; ex: string; t: string }
  | { k: 'act'; t: string }
  | { k: 'thread'; chat: string }
  | { k: 'in'; chat: string; who: string; t: string }
  | { k: 'out'; chat: string; t: string }
  | { k: 'missed'; who: string }
  | { k: 'call'; who: string }
  | { k: 'hang' }
  | { k: 'bg'; id: string }
  | { k: 'show'; list: [string, string][] }
  | { k: 'clue'; id: string }
  | { k: 'sense'; id: string }
  | { k: 'pause'; n: number }
  | { k: 'fx'; d: Partial<Record<MeterId, number>> }
  | { k: 'choice'; prompt: string; secs: number; opts: { i: number; id: string; t: string; k: Opt['k'] }[] }
  | { k: 'end'; id: string };

export interface RunState {
  v: Record<string, Value>;
  st: [number, number][];
  ch: number;
  cc: number;
  th: string;
  nd: string;
  seed: number;
  run: number;
  /** beats that are decided but not shown yet */
  q: Beat[];
  done?: string;
}

export interface StartOptions {
  name: string;
  seed: number;
  /** 1 for the first time this story is played, 2 for the second... */
  run: number;
  vars?: Record<string, Value>;
  /** start somewhere else than the story's first node (hook, echoes) */
  at?: string;
}

const clamp = (n: number) => (n < 0 ? 0 : n > 100 ? 100 : n);

/** Splits on a separator that is not inside nested braces. */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === sep && depth === 0) { out.push(s.slice(from, i)); from = i + 1; }
  }
  out.push(s.slice(from));
  return out;
}

export function formatText(src: string, name: string, vars: Record<string, Value>, seed: number, run: number): string {
  if (!src.includes('{')) return src;
  let out = '';
  for (let i = 0; i < src.length; i++) {
    if (src[i] !== '{') { out += src[i]; continue; }
    let depth = 1, j = i + 1;
    while (j < src.length && depth > 0) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
    const inner = src.slice(i + 1, j - 1);
    i = j - 1;
    if (inner === 'name') { out += name; continue; }
    if (inner.startsWith('~')) {
      const parts = splitTop(inner.slice(1), '|');
      const pick = (hash32(`${seed}|${src}`) + run) % parts.length;
      out += formatText(parts[pick].trim(), name, vars, seed, run);
      continue;
    }
    const q = splitTop(inner, '?');
    if (q.length > 1) {
      const cond = q[0].trim();
      const parts = splitTop(q.slice(1).join('?'), '|');
      const pick = test(cond, vars) ? parts[0] : parts.slice(1).join('|');
      out += formatText((pick ?? '').trim(), name, vars, seed, run);
      continue;
    }
    const val = vars[inner.trim()];
    out += val === undefined ? '' : String(val);
  }
  return out.replace(/ {2,}/g, ' ').replace(/ ([,.!?;:])/g, '$1').trim();
}

export class Run {
  story: Story;
  name: string;
  s: RunState;
  /** test hook: called with every block that starts to run */
  trace: ((block: number) => void) | null = null;
  private pending: Extract<Op, ['q', ...unknown[]]> | null = null;

  constructor(story: Story, opt: StartOptions, saved?: RunState) {
    this.story = story;
    this.name = opt.name;
    if (saved) {
      this.s = JSON.parse(JSON.stringify(saved)) as RunState;
      return;
    }
    const v: Record<string, Value> = { ...story.meters, run: opt.run };
    for (const [key, list] of Object.entries(story.vary)) v[key] = list[(opt.run - 1) % list.length];
    Object.assign(v, opt.vars ?? {});
    this.s = { v, st: [], ch: -2, cc: 0, th: '', nd: '', seed: opt.seed, run: opt.run, q: [] };
    this.go(opt.at ?? story.start);
  }

  snapshot(): RunState { return JSON.parse(JSON.stringify(this.s)) as RunState; }

  private go(label: string) {
    const n = this.story.nodes[label];
    if (!n) throw new Error(`${this.story.id}: unknown node "${label}"`);
    this.trace?.(n[0]);
    this.s.st = [[n[0], 0]];
    this.s.nd = label;
    if (n[1] !== this.s.ch) {
      this.s.ch = n[1];
      if (n[1] >= 0) {
        this.s.cc++;
        this.s.q.push({ k: 'chapter', i: n[1], count: this.s.cc });
      }
    }
  }

  text(t: string): string { return formatText(t, this.name, this.s.v, this.s.seed, this.s.run); }

  private apply(list: Fx[]) {
    const d: Partial<Record<MeterId, number>> = {};
    const v = this.s.v;
    for (const [key, op, val] of list) {
      const meter = METERS.includes(key as MeterId);
      if (op === '=') v[key] = val;
      else {
        const old = typeof v[key] === 'number' ? (v[key] as number) : v[key] === true ? 1 : 0;
        const n = Number(val);
        v[key] = op === '+' ? old + n : old - n;
      }
      if (meter) {
        v[key] = clamp(Number(v[key]));
        if (op !== '=') d[key as MeterId] = (d[key as MeterId] ?? 0) + (op === '+' ? Number(val) : -Number(val));
      }
    }
    if (Object.keys(d).length) this.s.q.push({ k: 'fx', d });
  }

  /** The next thing to show. Returns the choice or the end again until it is dealt with. */
  next(): Beat {
    for (let guard = 0; guard < 100000; guard++) {
      if (this.s.q.length) return this.s.q.shift()!;
      if (this.s.done) return { k: 'end', id: this.s.done };
      const top = this.s.st[this.s.st.length - 1];
      if (!top) throw new Error(`${this.story.id}: story stops at "${this.s.nd}" without an ending`);
      const ops = this.story.blocks[top[0]];
      if (top[1] >= ops.length) { this.s.st.pop(); continue; }
      const op = ops[top[1]];
      if (op[0] === 'q') {
        this.pending = op;
        const opts = op[3]
          .map((o, i) => ({ i, id: o.id, t: this.text(o.t), k: o.k, c: o.c }))
          .filter(o => !o.c || test(o.c, this.s.v))
          .map(({ i, id, t, k }) => ({ i, id, t, k }));
        return { k: 'choice', prompt: this.text(op[1]), secs: op[2], opts };
      }
      top[1]++;
      switch (op[0]) {
        case 'n': return { k: 'text', t: this.text(op[1]) };
        case 'd': return { k: 'say', who: op[1], ex: op[2], t: this.text(op[3]) };
        case 't': this.s.th = op[1]; return { k: 'thread', chat: op[1] };
        case 'i': return { k: 'in', chat: this.s.th, who: op[1] || this.s.th, t: this.text(op[2]) };
        case 'o': return { k: 'out', chat: this.s.th, t: this.text(op[1]) };
        case 'm': return { k: 'missed', who: op[1] };
        case 'r': return { k: 'call', who: op[1] };
        case 'u': return { k: 'hang' };
        case 'b': return { k: 'bg', id: op[1] };
        case 's': return { k: 'show', list: op[1] };
        case 'c': this.s.v[`clue_${op[1]}`] = 1; return { k: 'clue', id: op[1] };
        case 'h': return { k: 'sense', id: op[1] };
        case 'p': return { k: 'pause', n: op[1] };
        case 'x': this.apply(op[1]); break;
        case 'g': this.go(op[1]); break;
        case 'e': this.s.done = op[1]; this.s.v.end = op[1]; break;
        case 'f': {
          const hit = op[1].find(([c]) => !c || test(c, this.s.v));
          if (hit) { this.trace?.(hit[1]); this.s.st.push([hit[1], 0]); }
          break;
        }
      }
    }
    throw new Error(`${this.story.id}: endless loop at "${this.s.nd}"`);
  }

  choose(i: number) {
    if (!this.pending) throw new Error('no choice is open');
    const o = this.pending[3][i];
    const t = this.text(o.t);
    this.s.st[this.s.st.length - 1][1]++;
    this.pending = null;
    this.s.q.push(o.k === 'msg' ? { k: 'out', chat: this.s.th, t } : o.k === 'say' ? { k: 'say', who: 'me', ex: '', t } : { k: 'act', t });
    if (o.fx) this.apply(o.fx);
    this.trace?.(o.b);
    this.s.st.push([o.b, 0]);
  }
}
