// One evening of play: turns the beats of a story into what the screen shows, with real pauses,
// typing dots, timers and autosave. It knows nothing about React; the views only listen to it.
import { Run } from '../engine/runtime.ts';
import type { Beat, RunState } from '../engine/runtime.ts';
import { hash32 } from '../engine/parse.ts';
import { METERS } from '../engine/types.ts';
import type { MeterId } from '../engine/types.ts';
import * as D from '../campaign/director.ts';
import { library, loadFrame, loadStory } from './packs.ts';
import type { PackedStory } from './packs.ts';
import { current, noProgress, progress, putSave } from './store.ts';
import type { Contact, Entry, Msg, Save, View } from './store.ts';
import * as sound from './sound.ts';
import { vibrate } from './shell.ts';

export type Phase = 'busy' | 'card' | 'tap' | 'choice' | 'call' | 'end' | 'over';
export type ChoiceBeat = Extract<Beat, { k: 'choice' }>;
export interface EndInfo { id: string; title: string; kind: string; text: string; hidden: boolean; first: boolean; found: number; total: number }
export interface Float { id: number; m: MeterId; n: number }

const emptyView = (): View => ({ log: [], bg: 'windows', show: [], chats: {}, order: [], unread: [], contacts: {}, chat: '', heart: false, clues: [], from: 0 });
export const world = (): D.World => ({ cards: library().stories, frame: frameScenes, themes: current().settings.themes });
let frameScenes: [string, string][] = [];
let count = 0;

export class Session {
  mode: 'story' | 'secret';
  slot: string;
  story!: PackedStory;
  run!: Run;
  view: View = emptyView();
  camp: D.CampaignState | null = null;
  phase: Phase = 'busy';
  choice: ChoiceBeat | null = null;
  /** moment when a timed choice decides by itself, 0 = no hurry */
  deadline = 0;
  seconds = 0;
  typing = '';
  end: EndInfo | null = null;
  toast: { t: string; id: number; kind: string } | null = null;
  floats: Float[] = [];
  caller = '';
  card = { n: '', title: '', sub: '' };
  fast = false;
  error = '';
  version = 0;
  readonly uid = ++count;
  private subs = new Set<() => void>();
  private timer = 0;
  private then: (() => void) | null = null;
  private clock = 0;
  private dead = false;
  private ids = 1;
  private before: Record<MeterId, number> = { thrill: 0, exposure: 0, reputation: 0, leverage: 0 };

  constructor(mode: 'story' | 'secret', slot: string) { this.mode = mode; this.slot = slot; }

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.version;
  private paint() { this.version++; this.subs.forEach(f => f()); }

  // ------------------------------------------------------------ starting

  async startStory(id: string) {
    const story = await loadStory(id);
    const runs = (current().prog[id] ?? noProgress()).runs;
    this.story = story;
    this.run = new Run(story, { name: current().name, seed: hash32(`${id}|${current().since}`), run: runs + 1 });
    this.pump();
  }

  async startSecret() {
    await this.frame();
    this.camp = D.begin(hash32(`${Date.now()}|${Math.random()}`), world());
    await this.openPart();
  }

  private async frame() { if (!frameScenes.length) frameScenes = (await loadFrame()).echoes.filter(([l]) => !l.startsWith('_')); }

  async load(s: Save) {
    this.view = JSON.parse(JSON.stringify(s.view)) as View;
    this.camp = s.camp ? (JSON.parse(JSON.stringify(s.camp)) as D.CampaignState) : null;
    if (this.camp) await this.frame();
    const story = s.story === 'campaign' ? await loadFrame() : await loadStory(s.story);
    this.story = story;
    const same = story.v === s.v;
    if (same || story.nodes[s.run.nd]) {
      this.run = same ? new Run(story, { name: current().name, seed: s.run.seed, run: s.run.run }, s.run)
        : new Run(story, { name: current().name, seed: s.run.seed, run: s.run.run, vars: s.run.v, at: s.run.nd });
    } else this.run = new Run(story, { name: current().name, seed: s.run.seed, run: s.run.run });
    if (this.view.heart) sound.heart(true);
    const b = this.peek();
    if (b.k === 'choice' || b.k === 'end' || !this.view.log.length) this.pump();
    else { this.phase = 'tap'; this.paint(); }
  }

  close() { this.dead = true; this.stop(); clearTimeout(this.clock); sound.heart(false); }

  // ------------------------------------------------------------ saving

  private pack(): Save {
    const v = this.view;
    const from = Math.max(0, Math.min(v.from, v.log.length - 160), v.log.length - 420);
    const view = { ...v, log: v.log.slice(from), from: Math.max(0, v.from - from) };
    return {
      at: Date.now(), mode: this.mode, story: this.story.id === 'c00r00' ? 'campaign' : this.story.id, v: this.story.v, title: this.title(),
      chapter: this.card.title, count: this.camp ? this.camp.n : this.run.s.cc, run: this.run.snapshot(), view: JSON.parse(JSON.stringify(view)) as View,
      ...(this.camp ? { camp: JSON.parse(JSON.stringify(this.camp)) as D.CampaignState } : {}),
    };
  }
  autosave() { if (!this.dead && this.run && this.phase !== 'end') putSave(this.slot, this.pack()); }
  saveTo(slot: string) { putSave(slot, this.pack()); this.say('Saved', 'ok'); }
  title() { return this.camp ? 'Secret Mode' : this.story.title; }

  // ------------------------------------------------------------ the loop

  private later(ms: number, f: () => void) {
    this.stop();
    const speed = this.fast ? 0 : [1.6, 1, 0.45][current().settings.speed] ?? 1;
    this.then = f;
    this.timer = window.setTimeout(() => { this.then = null; if (!this.dead) f(); }, ms * speed);
  }
  private stop() { clearTimeout(this.timer); this.then = null; }

  /** a tap on the page: skip a pause, or show the next lines */
  tap = () => {
    if (this.dead) return;
    if (this.phase === 'busy' && this.then) { const f = this.then; this.stop(); f(); return; }
    if (this.phase === 'card') { this.stop(); this.pump(); return; }
    if (this.phase === 'tap') this.pump();
  };
  answer = () => { if (this.phase === 'call') { sound.stopRing(); this.push({ k: 'call', t: '', who: this.caller }); this.caller = ''; this.pump(); } };

  private peek(): Beat {
    const b = this.run.next();
    if (b.k !== 'choice' && b.k !== 'end') this.run.s.q.unshift(b);
    return b;
  }

  /** after something was shown: go on by itself, or wait for a tap */
  private rest(auto = 0) {
    let next: Beat;
    try { next = this.peek(); } catch (e) { this.fail(e); return; }
    this.track();
    const flows = next.k === 'choice' || next.k === 'fx' || next.k === 'clue' || next.k === 'sense' || next.k === 'bg' || next.k === 'show'
      || next.k === 'pause' || next.k === 'out' || next.k === 'thread' || (auto > 0 && next.k === 'in') || (auto > 1 && next.k !== 'chapter' && next.k !== 'end');
    if (flows || (this.fast && next.k !== 'end')) { this.phase = 'busy'; this.later(next.k === 'in' ? 260 : next.k === 'choice' ? 420 : 160, this.pump); }
    else this.phase = 'tap';
    this.autosave();
    this.paint();
  }

  private track() {
    const id = this.story.id, nd = this.run.s.nd;
    if (id === 'c00r00') return;
    const route = this.story.nodes[nd]?.[2];
    const p = current().prog[id];
    if (p && p.seen.includes(nd) && (!route || p.routes.includes(route))) return;
    if (this.fast) this.fast = false;
    progress(id, o => ({ ...o, last: Date.now(), seen: o.seen.includes(nd) ? o.seen : [...o.seen, nd], routes: route && !o.routes.includes(route) ? [...o.routes, route] : o.routes }));
  }
  /** has this page been read in an earlier play? Then fast forward is offered. */
  known() { const p = current().prog[this.story?.id]; return !!p && p.runs > 0 && p.seen.includes(this.run.s.nd); }
  setFast(on: boolean) { this.fast = on; if (on) this.tap(); this.paint(); }

  private key(who: string) { return who === 'me' ? 'me' : `${this.story.id}:${who}`; }
  /** makes sure the phone knows this person and returns the key */
  contact(who: string): string {
    const k = this.key(who);
    if (k !== 'me' && !this.view.contacts[k]) {
      const c = this.story.cast.find(x => x.id === who);
      this.view.contacts[k] = c ? { name: c.name, art: c.art, outfit: c.outfit } : { name: who, art: '-', outfit: '-' };
    }
    return k;
  }
  who(key: string): Contact | undefined { return this.view.contacts[key]; }

  private push(e: Entry) { this.view.log.push(e); }
  private stage(list: [string, string][]) { this.view.show = list.slice(0, 3).map(([w, e]) => [this.contact(w), e || 'calm']); }
  private onStage(who: string, ex: string) {
    const k = this.contact(who);
    if (k === 'me') return;
    if (this.view.contacts[k].art === '-') return;
    const at = this.view.show.findIndex(([x]) => x === k);
    if (at >= 0) { if (ex) this.view.show = this.view.show.map((s, i) => (i === at ? [k, ex] : s)); return; }
    const list = [...this.view.show];
    if (list.length >= 3) list.splice(1, 1);
    this.view.show = [...list, [k, ex || 'calm']];
  }
  private msg(chat: string, m: Msg) {
    const v = this.view;
    (v.chats[chat] ??= []).push(m);
    if (v.chats[chat].length > 120) v.chats[chat].splice(0, v.chats[chat].length - 120);
    v.order = [chat, ...v.order.filter(x => x !== chat)].slice(0, 60);
    if (!m.me && !v.unread.includes(chat)) v.unread.push(chat);
  }
  read(chat: string) { if (this.view.unread.includes(chat)) { this.view.unread = this.view.unread.filter(x => x !== chat); this.paint(); } }
  say(t: string, kind = '') { this.toast = { t, kind, id: this.ids++ }; this.paint(); }

  /** a clock for the phone: starts late in the evening and runs with the story */
  time() {
    const s = this.run.s, m = 21 * 60 + (s.seed % 130) + Math.floor(this.view.log.length * 0.6) + Math.max(0, s.cc - 1) * 34;
    return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  private pump = () => {
    if (this.dead) return;
    this.typing = '';
    try { this.beat(this.run.next()); } catch (e) { this.fail(e); }
  };
  private fail(e: unknown) { this.error = e instanceof Error ? e.message : String(e); this.phase = 'over'; this.paint(); }

  private beat(b: Beat) {
    const v = this.view;
    switch (b.k) {
      case 'chapter': return this.chapter(b.i, b.count);
      case 'text': this.push({ k: 'text', t: b.t }); return this.rest();
      case 'act': this.push({ k: 'act', t: b.t }); return this.rest(2);
      case 'say': {
        this.onStage(b.who, b.ex);
        this.push({ k: 'say', who: this.contact(b.who), ex: b.ex, t: b.t });
        return this.rest(b.who === 'me' ? 2 : 0);
      }
      case 'thread': v.chat = this.contact(b.chat); return this.pump();
      case 'in': {
        const chat = this.contact(b.chat), who = this.contact(b.who);
        this.phase = 'busy'; this.typing = who; this.paint();
        this.later(420 + Math.min(1900, b.t.length * 22), () => {
          this.typing = '';
          this.push({ k: 'in', chat, who, t: b.t });
          this.msg(chat, { me: 0, who, t: b.t, s: this.time() });
          v.unread = v.unread.filter(x => x !== chat);
          sound.play('message'); this.rest(1);
        });
        return;
      }
      case 'out': {
        const chat = this.contact(b.chat);
        this.push({ k: 'out', chat, t: b.t }); this.msg(chat, { me: 1, who: 'me', t: b.t, s: this.time() });
        sound.play('sent'); return this.rest(2);
      }
      case 'missed': {
        const k = this.contact(b.who);
        this.push({ k: 'missed', who: k, t: '' }); this.msg(k, { me: 0, who: k, t: 'Missed call', s: this.time(), k: 'missed' });
        sound.play('buzz'); this.buzz([0, 400, 200, 400]); return this.rest();
      }
      case 'call': {
        const k = this.contact(b.who);
        this.caller = k; this.phase = 'call'; this.msg(k, { me: 0, who: k, t: 'Call', s: this.time(), k: 'call' }); v.unread = v.unread.filter(x => x !== k);
        if (this.fast) { this.answer(); return; }
        sound.startRing(); this.buzz([0, 500, 300, 500]); this.autosave(); this.paint(); return;
      }
      case 'hang': this.push({ k: 'hang', t: '' }); sound.play('hang'); return this.rest(2);
      case 'bg': v.bg = b.id; return this.pump();
      case 'show': this.stage(b.list); return this.pump();
      case 'clue': {
        if (!v.clues.includes(this.key(b.id))) {
          v.clues.push(this.key(b.id));
          const c = this.story.clues.find(x => x.id === b.id);
          this.push({ k: 'clue', t: c?.title ?? b.id, who: b.id });
          if (this.story.id !== 'c00r00') progress(this.story.id, p => ({ ...p, clues: p.clues.includes(b.id) ? p.clues : [...p.clues, b.id] }));
          this.say(`Clue board: ${c?.title ?? b.id}`, 'clue'); sound.play('clue');
        }
        return this.rest(2);
      }
      case 'sense': {
        if (b.id === 'heart') { v.heart = true; sound.heart(true); }
        else if (b.id === 'heart0') { v.heart = false; sound.heart(false); }
        else if (b.id === 'buzz') { sound.play('buzz'); this.buzz([0, 180, 90, 180]); }
        else sound.play(b.id);
        this.phase = 'busy'; this.paint(); this.later(b.id === 'buzz' ? 380 : 60, this.pump); return;
      }
      case 'pause': this.phase = 'busy'; this.paint(); this.later(Math.min(4, b.n) * 650, this.pump); return;
      case 'fx': {
        for (const m of METERS) { const n = b.d[m]; if (n) this.floats.push({ id: this.ids++, m, n }); }
        const gone = this.floats.map(f => f.id);
        window.setTimeout(() => { this.floats = this.floats.filter(f => !gone.includes(f.id)); this.paint(); }, 1900);
        return this.rest(2);
      }
      case 'choice': {
        this.fast = false;
        this.choice = b; this.phase = 'choice'; this.deadline = 0; this.seconds = b.secs;
        clearTimeout(this.clock);
        if (b.secs && current().settings.timers) {
          this.deadline = Date.now() + b.secs * 1000;
          this.clock = window.setTimeout(() => { if (this.choice === b) this.pick(b.opts[b.opts.length - 1].i, true); }, b.secs * 1000);
        }
        this.autosave(); this.paint(); return;
      }
      case 'end': return this.finish(b.id);
    }
  }
  private buzz(p: number[]) { if (current().settings.haptics) vibrate(p); }

  pick = (i: number, late = false) => {
    if (this.phase !== 'choice' || !this.choice) return;
    clearTimeout(this.clock);
    const o = this.choice.opts.find(x => x.i === i);
    if (!o) return;
    if (late) this.push({ k: 'note', t: 'Too slow.' });
    if (this.story.id !== 'c00r00') progress(this.story.id, p => (p.tried.includes(o.id) ? p : { ...p, tried: [...p.tried, o.id] }));
    sound.play('tick'); this.buzz([0, 12]);
    this.choice = null; this.deadline = 0;
    this.run.choose(i);
    this.phase = 'busy';
    this.pump();
  };
  /** time left while the phone or the menu covers a timed choice */
  hold(on: boolean) {
    if (!this.choice || !this.deadline) return;
    if (on) { clearTimeout(this.clock); this.seconds = Math.max(2, (this.deadline - Date.now()) / 1000); this.deadline = 0; const c = this.choice; this.resumeClock = () => { this.deadline = Date.now() + this.seconds * 1000; this.clock = window.setTimeout(() => { if (this.choice === c) this.pick(c.opts[c.opts.length - 1].i, true); }, this.seconds * 1000); this.resumeClock = null; this.paint(); }; }
    this.paint();
  }
  resumeClock: (() => void) | null = null;

  // ------------------------------------------------------------ chapters, endings, Secret Mode

  private chapter(i: number, count: number) {
    const ch = this.story.chapters[i], v = this.view;
    if (this.camp && this.camp.now.k === 'life' && count > 1) {
      this.camp.n++;
      const p = D.interruption(this.camp, world());
      if (p) {
        // put the chapter back and let somebody from an old story in first
        this.run.s.q.unshift({ k: 'chapter', i, count });
        this.camp.n--;
        D.interrupt(this.camp, p, this.run.snapshot());
        void this.openPart();
        return;
      }
    } else if (this.camp && this.camp.now.k === 'life') this.camp.n++;
    v.bg = ch.bg; this.stage(ch.show); v.from = v.log.length; v.heart = false; v.chat = ''; sound.heart(false);
    this.push({ k: 'chapter', t: ch.title });
    if (this.story.id !== 'c00r00') progress(this.story.id, p => ({ ...p, pics: p.pics.includes(i) ? p.pics : [...p.pics, i] }));
    this.show(this.camp ? `Chapter ${this.camp.n}` : `Chapter ${count}`, ch.title, this.camp ? this.story.title : '');
  }
  private show(n: string, title: string, sub: string) {
    this.card = { n, title, sub };
    this.phase = 'card'; sound.play('page'); sound.mood(this.view.bg);
    this.track(); this.autosave(); this.paint();
    this.later(this.fast ? 500 : 2600, this.pump);
  }

  private async openPart() {
    const c = this.camp!, p = c.now, v = this.view;
    this.phase = 'busy'; this.end = null; this.paint();
    try {
      if (p.k === 'frame') {
        this.story = await loadFrame();
        this.run = new Run(this.story, { name: current().name, seed: c.seed, run: D.season(c) + 1, at: p.at, vars: { ...D.frameVars(c), ...D.startVars(c, this.story.meters, c.frame) } });
        v.from = v.log.length; v.show = []; v.chat = ''; v.heart = false;
        const title = this.story.routes.find(r => r.id === p.at)?.title ?? 'The Ledger';
        this.take(); this.push({ k: 'chapter', t: title });
        this.show(`Chapter ${c.n}`, title, 'The Ledger');
      } else if (p.k === 'hook') {
        this.story = await loadStory(p.id);
        this.run = new Run(this.story, { name: current().name, seed: hash32(`${c.seed}|${p.id}`), run: p.run, at: this.story.hook || 'hook', vars: D.startVars(c, this.story.meters, {}) });
        v.show = []; v.chat = ''; this.push({ k: 'note', t: '* * *' }); this.pump();
      } else if (p.k === 'life') {
        const carry = this.run && this.story.id === p.id ? D.carried(this.run.s.v) : {};
        this.story = await loadStory(p.id);
        this.run = new Run(this.story, { name: current().name, seed: hash32(`${c.seed}|${p.id}`), run: p.run, vars: D.startVars(c, this.story.meters, carry) });
        this.pump();
      } else {
        const life = c.past[p.past];
        this.story = await loadStory(p.id);
        this.before = { ...c.meters };
        for (const m of METERS) this.before[m] = Number(c.held?.v[m] ?? c.meters[m]);
        this.run = new Run(this.story, { name: current().name, seed: hash32(`${c.seed}|${p.id}|${c.n}`), run: Number(life.vars.run ?? 1), at: p.at, vars: { ...life.vars, ...this.before, secret: 1 } });
        v.chat = ''; this.push({ k: 'note', t: 'Your phone lights up.' }); sound.play('buzz'); this.buzz([0, 180, 90, 180]);
        this.pump();
      }
    } catch (e) { this.fail(e); }
  }
  /** background and people of a frame scene are known before its card is shown */
  private take() {
    for (let n = 0; n < 6; n++) {
      const b = this.peek();
      if (b.k === 'bg') { this.view.bg = b.id; this.run.s.q.shift(); } else if (b.k === 'show') { this.stage(b.list); this.run.s.q.shift(); } else return;
    }
  }

  private finish(id: string) {
    const v = this.view;
    v.heart = false; sound.heart(false); this.fast = false;
    if (this.camp) {
      const c = this.camp, p = c.now;
      if (p.k === 'echo') {
        const held = D.resume(c, this.before, this.run.s.v);
        this.push({ k: 'note', t: '* * *' });
        void loadStory((c.now as { id: string }).id).then(s => { this.story = s; this.run = new Run(s, { name: current().name, seed: held.seed, run: held.run }, held); this.pump(); }, e => this.fail(e));
        return;
      }
      D.settle(c, this.run.s.v, world());
      if (p.k === 'life') { this.ending(id); return; }
      D.forward(c, world());
      void this.openPart();
      return;
    }
    this.ending(id);
  }

  private ending(id: string) {
    const s = this.story, e = s.endings.find(x => x.id === id);
    const old = current().prog[s.id] ?? noProgress();
    const first = !old.ends[id];
    progress(s.id, p => ({ ...p, runs: p.runs + 1, last: Date.now(), ends: { ...p.ends, [id]: (p.ends[id] ?? 0) + 1 } }));
    const now = current().prog[s.id];
    this.end = { id, title: e?.title ?? id, kind: e?.kind ?? '', text: e?.text ?? '', hidden: !!e?.hidden, first, found: Object.keys(now.ends).length, total: s.endings.length };
    this.phase = 'end'; sound.play('ending'); sound.mood('');
    if (this.camp) { D.forward(this.camp, world()); this.pendingSave(); } else putSave(this.slot, null);
    this.paint();
  }
  /** Secret Mode: the ending is on screen, but the save already stands at the next door */
  private pendingSave() {
    const s = this.pack();
    putSave(this.slot, { ...s, chapter: 'Between two lives', next: true });
  }
  /** Secret Mode: leave the ending and walk on */
  goOn = () => { if (this.phase === 'end' && this.camp) void this.openPart(); };
  /** a Secret Mode save that stands between two parts */
  async continueSecret(s: Save) {
    await this.frame();
    this.camp = JSON.parse(JSON.stringify(s.camp)) as D.CampaignState;
    this.view = JSON.parse(JSON.stringify(s.view)) as View;
    this.story = s.story === 'campaign' ? await loadFrame() : await loadStory(s.story);
    await this.openPart();
  }

  meters(): Record<MeterId, number> {
    const v = this.run?.s.v ?? {};
    return { thrill: Number(v.thrill ?? 0), exposure: Number(v.exposure ?? 0), reputation: Number(v.reputation ?? 0), leverage: Number(v.leverage ?? 0) };
  }
  state(): RunState { return this.run.s; }
}
