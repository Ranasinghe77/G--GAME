// Turns the writers' plain-text story files into a compiled Story.
import { compileExpr, parseFx } from './expr.ts';
import type { Cast, Chapter, Clue, Ending, Fx, Notes, Op, Opt, Route, Story, Theme, Twist } from './types.ts';
import { EXPRESSIONS, METERS, OUTFITS, SOUNDS, THEMES } from './types.ts';

export interface SourceFile { name: string; text: string }
export interface Problem { at: string; msg: string }
export interface ParseResult { story: Story; notes: Notes; problems: Problem[]; where: Map<string, string> }

interface Line { indent: number; text: string; at: string }

export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return h >>> 0;
}

function linesOf(f: SourceFile): Line[] {
  const out: Line[] = [];
  f.text.replace(/\r/g, '').split('\n').forEach((raw, i) => {
    const t = raw.replace(/\t/g, '    ');
    const text = t.trim();
    if (!text || text.startsWith('//')) return;
    out.push({ indent: t.length - t.trimStart().length, text, at: `${f.name}:${i + 1}` });
  });
  return out;
}

export function parseStory(id: string, header: SourceFile, chapters: SourceFile[], echo?: SourceFile): ParseResult {
  const problems: Problem[] = [];
  const bad = (at: string, msg: string) => { problems.push({ at, msg }); };
  const where = new Map<string, string>();

  const story: Story = {
    id, cat: Number(id.slice(1, 3)) || 0, title: '', tagline: '', themes: [], mood: '', setting: '',
    meters: { thrill: 20, exposure: 10, reputation: 60, leverage: 10 }, vary: {},
    cast: [], clues: [], endings: [], routes: [], chapters: [], nodes: {}, blocks: [], start: '', hook: '', echoes: [],
  };
  const notes: Notes = { premise: '', opening: '', twists: [] };

  // ---- header -------------------------------------------------------------
  let section = '';
  for (const { text, at } of linesOf(header)) {
    const sec = /^\[(\w+)\]$/.exec(text);
    if (sec) { section = sec[1].toLowerCase(); continue; }
    if (!section) {
      const m = /^([a-z]+)\s*:\s*(.*)$/.exec(text);
      if (!m) { bad(at, `header line is not "key: value"`); continue; }
      const [, key, val] = m;
      switch (key) {
        case 'title': story.title = val; break;
        case 'tagline': story.tagline = val; break;
        case 'themes':
          story.themes = val.split(/[\s,]+/).filter(Boolean) as Theme[];
          for (const t of story.themes) if (!THEMES.includes(t)) bad(at, `unknown theme "${t}" (use ${THEMES.join(', ')})`);
          break;
        case 'mood': story.mood = val; break;
        case 'setting': story.setting = val; break;
        case 'premise': notes.premise = val; break;
        case 'opening': notes.opening = val; break;
        case 'meters':
          for (const p of val.split(',')) {
            const mm = /^\s*(\w+)\s*[=:]?\s*(\d+)\s*$/.exec(p);
            if (!mm || !METERS.includes(mm[1] as never)) bad(at, `bad meter "${p.trim()}"`);
            else story.meters[mm[1] as keyof Story['meters']] = Number(mm[2]);
          }
          break;
        case 'vary':
          for (const p of val.split(';')) {
            const mm = /^\s*(\w+)\s*=\s*(.+)$/.exec(p);
            if (!mm) bad(at, `bad vary "${p.trim()}" (write: vary: culprit = luca, marta)`);
            else story.vary[mm[1]] = mm[2].split(',').map(s => s.trim()).filter(Boolean);
          }
          break;
        case 'category': break;
        default: bad(at, `unknown header key "${key}"`);
      }
      continue;
    }
    const c = text.split('|').map(s => s.trim());
    if (section === 'cast') {
      if (c.length < 6) { bad(at, `cast line needs: id | Name | age | art | outfit | role | motive | secret`); continue; }
      const m: Cast = { id: c[0], name: c[1], age: Number(c[2]), art: c[3], outfit: c[4], role: c[5], motive: c[6], secret: c[7] };
      if (!/^[a-z][a-z0-9_]*$/.test(m.id) || m.id === 'me') bad(at, `cast id "${m.id}" must be lower case and not "me"`);
      if (m.art.startsWith('=')) { // the same person under another name
        const same = story.cast.find(x => x.id === m.art.slice(1));
        if (same) { m.alias = same.id; m.art = same.art; } else bad(at, `"${m.art}" is not in the list above`);
      }
      if (story.cast.some(x => x.id === m.id)) bad(at, `duplicate cast id "${m.id}"`);
      if (!Number.isFinite(m.age)) bad(at, `cast age "${c[2]}" is not a number`);
      if (m.art !== '-' && !OUTFITS.includes(m.outfit as never)) bad(at, `unknown outfit "${m.outfit}" (use ${OUTFITS.join(', ')})`);
      story.cast.push(m);
    } else if (section === 'clues') {
      if (c.length < 3) { bad(at, `clue line needs: id | Title | text`); continue; }
      story.clues.push({ id: c[0], title: c[1], text: c.slice(2).join(' | ') } as Clue);
    } else if (section === 'routes') {
      if (c.length < 3) { bad(at, `route line needs: id | Title | text`); continue; }
      story.routes.push({ id: c[0], title: c[1], text: c.slice(2).join(' | ') } as Route);
    } else if (section === 'twists') {
      const pl = /^planted\s*:\s*(.+)$/i.exec(c[2] ?? '');
      if (!pl) { bad(at, `twist line needs: node | what is revealed | planted: node_a, node_b`); continue; }
      notes.twists.push({ node: c[0], text: c[1], planted: pl[1].split(',').map(s => s.trim()).filter(Boolean) } as Twist);
    } else if (section === 'endings') {
      if (c.length < 4) { bad(at, `ending line needs: id | Title | kind | hint   (put * before the id of a hidden ending)`); continue; }
      const hidden = c[0].startsWith('*');
      story.endings.push({ id: c[0].replace(/^\*\s*/, ''), title: c[1], kind: c[2], hidden, text: c.slice(3).join(' | ') } as Ending);
    } else bad(at, `unknown section [${section}]`);
  }

  const castIds = new Set(story.cast.map(c => c.id));
  const routeIds = new Set(story.routes.map(r => r.id));
  const optIds = new Set<string>();

  // ---- body ---------------------------------------------------------------
  function parseFile(file: SourceFile, isEcho: boolean) {
    const L = linesOf(file);
    let cur = 0;
    let label = '';

    const who = (id: string, at: string) => {
      if (id !== 'me' && !castIds.has(id)) bad(at, `"${id}" is not in the [cast] list`);
      return id;
    };
    const cond = (src: string, at: string) => {
      try { compileExpr(src); } catch (e) { bad(at, (e as Error).message); }
      return src.trim();
    };
    const fx = (src: string, at: string): Fx[] => {
      try { return parseFx(src); } catch (e) { bad(at, (e as Error).message); return []; }
    };
    const showList = (src: string, at: string): [string, string][] =>
      src.split(',').map(s => s.trim()).filter(Boolean).map(s => {
        const [w, ex = ''] = s.split(/\s+/);
        who(w, at);
        if (ex && !EXPRESSIONS.includes(ex as never)) bad(at, `unknown expression "${ex}" (use ${EXPRESSIONS.join(', ')})`);
        return [w, ex];
      });
    const newBlock = (ops: Op[]) => { story.blocks.push(ops); return story.blocks.length - 1; };

    function directive(s: string, at: string, ops: Op[]) {
      const m = /^!([a-z]+)\s*(.*)$/.exec(s);
      if (!m) { bad(at, `cannot read "${s}"`); return; }
      const [, d, arg] = m;
      switch (d) {
        case 'bg': ops.push(['b', arg]); break;
        case 'show': ops.push(['s', showList(arg, at)]); break;
        case 'hide': ops.push(['s', []]); break;
        case 'clue':
          if (!story.clues.some(c => c.id === arg)) bad(at, `clue "${arg}" is not in the [clues] list`);
          ops.push(['c', arg]); break;
        case 'missed': ops.push(['m', who(arg, at)]); break;
        case 'call': ops.push(['r', who(arg, at)]); break;
        case 'hangup': ops.push(['u']); break;
        case 'heart': ops.push(['h', arg === 'off' ? 'heart0' : 'heart']); break;
        case 'buzz': ops.push(['h', 'buzz']); break;
        case 'sound':
          if (!SOUNDS.includes(arg as never)) bad(at, `unknown sound "${arg}" (use ${SOUNDS.join(', ')})`);
          ops.push(['h', arg]); break;
        case 'pause': case 'wait': ops.push(['p', Number(arg) || 1]); break;
        case 'set': ops.push(['x', fx(arg, at)]); break;
        case 'goto': ops.push(['g', arg]); break;
        case 'end':
          if (!isEcho && !story.endings.some(e => e.id === arg)) bad(at, `ending "${arg}" is not in the [endings] list`);
          ops.push(['e', arg]); break;
        default: bad(at, `unknown command "!${d}"`);
      }
    }

    function choice(): Op {
      let prompt = '', secs = 0;
      const first = L[cur];
      if (first.text.startsWith('?')) {
        const m = /^\?\s*(?:(\d+)\s*s?\b)?\s*(.*)$/.exec(first.text)!;
        secs = m[1] ? Number(m[1]) : 0;
        prompt = m[2] ?? '';
        cur++;
        if (!L[cur] || !/^\*\s/.test(L[cur].text)) bad(first.at, `a "?" line must be followed by "* reply" lines`);
      }
      const opts: Opt[] = [];
      let base = -1;
      while (cur < L.length && /^\*\s/.test(L[cur].text)) {
        const ln = L[cur];
        if (base < 0) base = ln.indent;
        else if (ln.indent !== base) { if (ln.indent > base) bad(ln.at, `replies of one choice must have the same indentation`); break; }
        let t = ln.text.replace(/^\*\s+/, '');
        let c: string | undefined, to: string | undefined, f: Fx[] | undefined;
        for (;;) {
          let m = /^(.*?)\s*->\s*([A-Za-z0-9_]+)\s*$/.exec(t);
          if (m && to === undefined) { t = m[1]; to = m[2]; continue; }
          m = /^(.*?)\s*\{\s*if\s+([^{}]+)\}\s*$/.exec(t);
          if (m && c === undefined) { t = m[1]; c = cond(m[2], ln.at); continue; }
          // the condition may also stand in front of the reply
          m = /^\{\s*if\s+([^{}]+)\}\s*(.+)$/.exec(t);
          if (m && c === undefined) { t = m[2]; c = cond(m[1], ln.at); continue; }
          m = /^(.*?)\s*\[([^\[\]]*)\]\s*$/.exec(t);
          if (m && f === undefined) { t = m[1]; f = fx(m[2], ln.at); continue; }
          break;
        }
        cur++;
        const body = ops(base + 1, false);
        if (to) body.push(['g', to]);
        let k: Opt['k'] = 'do';
        if (/^>\s*/.test(t)) { k = 'msg'; t = t.replace(/^>\s*/, ''); }
        else if (/^["“]/.test(t)) { k = 'say'; t = t.replace(/^["“]\s*/, '').replace(/\s*["”]$/, ''); }
        if (!t) bad(ln.at, `reply has no text`);
        let oid = hash32(`${label}|${t}`).toString(36);
        while (optIds.has(oid)) oid += 'x';
        optIds.add(oid);
        const o: Opt = { id: oid, t, k, b: newBlock(body) };
        if (c) o.c = c;
        if (f && f.length) o.fx = f;
        opts.push(o);
      }
      if (opts.length < 3 || opts.length > 4) bad(first.at, `a choice needs 3 or 4 replies, this one has ${opts.length}`);
      if (opts.filter(o => !o.c).length < 2) bad(first.at, `at least 2 replies of a choice must have no {if ...} condition`);
      return ['q', prompt, secs, opts];
    }

    function ifChain(): Op {
      const first = L[cur];
      const chain: [string, number][] = [];
      let src = /^\{if\s+(.+)\}$/.exec(first.text);
      if (!src) { bad(first.at, `write {if condition} alone on its line, or use {condition ? text | other text} inside a line`); cur++; return ['f', []]; }
      let c = cond(src[1], first.at);
      cur++;
      for (;;) {
        chain.push([c, newBlock(ops(0, true))]);
        const ln = L[cur];
        if (!ln) { bad(first.at, `{if} is never closed with {/if}`); break; }
        cur++;
        if (/^\{(\/if|endif|end)\}$/.test(ln.text)) break;
        if (/^\{else\}$/.test(ln.text)) {
          chain.push(['', newBlock(ops(0, true))]);
          const e = L[cur];
          if (!e || !/^\{(\/if|endif|end)\}$/.test(e.text)) bad(first.at, `{if} is never closed with {/if}`);
          else cur++;
          break;
        }
        src = /^\{(?:elif|elseif|else if)\s+(.+)\}$/.exec(ln.text);
        if (!src) { bad(ln.at, `cannot read "${ln.text}"`); break; }
        c = cond(src[1], ln.at);
      }
      return ['f', chain];
    }

    function ops(minIndent: number, inIf: boolean): Op[] {
      const out: Op[] = [];
      while (cur < L.length) {
        const { indent, text: s, at } = L[cur];
        if (s.startsWith('::') || s.startsWith('==')) break;
        if (/^\{(?:else|elif\s.*|elseif\s.*|else if\s.*|\/if|endif|end)\}$/.test(s)) {
          if (inIf || minIndent > 0) break;
          bad(at, `"${s}" without {if}`); cur++; continue;
        }
        if (indent < minIndent) break;
        if (/^\{if\b/.test(s)) { out.push(ifChain()); continue; }
        if (s.startsWith('?') || /^\*\s/.test(s)) { out.push(choice()); continue; }
        cur++;
        if (s.startsWith('->')) {
          const m = /^->\s*([A-Za-z0-9_]+)\s*$/.exec(s);
          if (!m) bad(at, `cannot read "${s}"`); else out.push(['g', m[1]]);
          continue;
        }
        if (s.startsWith('!')) { directive(s, at, out); continue; }
        let m = /^~\s*([a-z][a-z0-9_]*)\s*$/.exec(s);
        if (m) { out.push(['t', who(m[1], at)]); continue; }
        m = /^<\s*(?:([a-z][a-z0-9_]*)\s*:\s+)?(.+)$/.exec(s);
        if (m) {
          if (m[1] && !castIds.has(m[1])) { out.push(['i', '', `${m[1]}: ${m[2]}`]); continue; }
          out.push(['i', m[1] ?? '', m[2]]); continue;
        }
        m = /^>\s*(.+)$/.exec(s);
        if (m) { out.push(['o', m[1]]); continue; }
        m = /^([a-z][a-z0-9_]*)\s*(?:\(\s*([a-z]*)\s*\))?\s*:\s+(.+)$/.exec(s);
        if (m) {
          who(m[1], at);
          const ex = m[2] ?? '';
          if (ex && !EXPRESSIONS.includes(ex as never)) bad(at, `unknown expression "${ex}" (use ${EXPRESSIONS.join(', ')})`);
          let t = m[3];
          const q = /^["“]([^"“”]*)["”]$/.exec(t);
          if (q) t = q[1];
          out.push(['d', m[1], ex, t]); continue;
        }
        if (/^\{[^{}~?|]*\?\s*(?:[<>*~]\s|![a-z]|->|[a-z][a-z0-9_]*\s*(?:\([a-z]+\))?:\s)/.test(s) || /^\{~\s*(?:[<>*]\s|->)/.test(s)) {
          bad(at, `{condition ? a | b} works inside one line only. Put the "<", ">" or "name:" in front of the {, or use {if} ... {else} ... {/if} on their own lines`);
          continue;
        }
        m = /^(.*\S)\s+->\s*([A-Za-z0-9_]+)$/.exec(s);
        if (m) { out.push(['n', m[1]], ['g', m[2]]); continue; }
        out.push(['n', s]);
      }
      return out;
    }

    let chap = -1;
    while (cur < L.length) {
      const { text: s, at } = L[cur];
      if (s.startsWith('==')) {
        cur++;
        const c = s.replace(/^=+\s*/, '').replace(/\s*=+$/, '').split('|').map(x => x.trim());
        if (c.length < 3) { bad(at, `chapter line needs: == number | Title | background | who is on screen`); continue; }
        const ch: Chapter = { n: c[0], title: c[1], bg: c[2], show: showList(c[3] ?? '', at) };
        where.set(`chapter ${story.chapters.length}`, at);
        story.chapters.push(ch);
        chap = story.chapters.length - 1;
        continue;
      }
      if (s.startsWith('::')) {
        cur++;
        let head = s.replace(/^::\s*/, '');
        let c = '';
        const mc = /\{\s*if\s+([^{}]+)\}/.exec(head);
        if (mc) { c = cond(mc[1], at); head = head.replace(mc[0], ' '); }
        const m = /^([A-Za-z0-9_]+)\s*(?:@\s*([A-Za-z0-9_]+))?\s*$/.exec(head.trim());
        if (!m) { bad(at, `cannot read node line "${s}" (write ":: label" or ":: label @route")`); continue; }
        label = m[1];
        const route = m[2] ?? '';
        if (route && !routeIds.has(route)) bad(at, `route "${route}" is not in the [routes] list`);
        if (story.nodes[label]) bad(at, `label "${label}" is used twice (first at ${where.get(label)})`);
        if (!isEcho && chap < 0) bad(at, `node "${label}" comes before the first "== chapter" line`);
        where.set(label, at);
        const body = ops(0, false);
        if (isEcho) {
          body.push(['e', 'echo']);
          if (label === 'hook') story.hook = label;
          else story.echoes.push([label, c]);
        } else if (!story.start) story.start = label;
        story.nodes[label] = [newBlock(body), isEcho ? -1 : chap, route];
        continue;
      }
      bad(at, `text before the first ":: label" line`);
      cur++;
    }
  }

  for (const f of chapters) parseFile(f, false);
  if (echo) parseFile(echo, true);
  return { story, notes, problems, where };
}
