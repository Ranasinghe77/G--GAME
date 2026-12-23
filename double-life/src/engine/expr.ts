import type { Fx, Value } from './types.ts';

// Conditions look like:  saw_camera and (trust>=2 or culprit=luca) and not lied
export type Vars = Record<string, Value>;
type Node = (v: Vars) => Value;

const TOKEN = /\s*(>=|<=|!=|==|=|>|<|\(|\)|[A-Za-z_][A-Za-z0-9_]*|-?\d+(?:\.\d+)?)/y;

function lex(src: string): string[] {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  let at = 0;
  while (at < src.length) {
    if (/^\s*$/.test(src.slice(at))) break;
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(src);
    if (!m) throw new Error(`bad condition "${src}" near "${src.slice(at, at + 12)}"`);
    out.push(m[1]);
    at = TOKEN.lastIndex;
  }
  return out;
}

const truthy = (x: Value | undefined): boolean => x !== undefined && x !== false && x !== 0 && x !== '' ;

export function compileExpr(src: string, seen?: (name: string, value?: string) => void): Node {
  const tok = lex(src);
  let i = 0;
  const peek = () => tok[i];
  const eat = () => tok[i++];

  function or(): Node {
    let l = and();
    while (peek() === 'or') { eat(); const a = l, b = and(); l = v => truthy(a(v)) || truthy(b(v)); }
    return l;
  }
  function and(): Node {
    let l = not();
    while (peek() === 'and') { eat(); const a = l, b = not(); l = v => truthy(a(v)) && truthy(b(v)); }
    return l;
  }
  function not(): Node {
    if (peek() === 'not') { eat(); const a = not(); return v => !truthy(a(v)); }
    return cmp();
  }
  function cmp(): Node {
    if (peek() === '(') {
      eat();
      const e = or();
      if (eat() !== ')') throw new Error(`missing ) in condition "${src}"`);
      return e;
    }
    const name = eat();
    if (!name || !/^[A-Za-z_]/.test(name) || ['and', 'or', 'not'].includes(name)) {
      throw new Error(`bad condition "${src}"`);
    }
    const op = peek();
    if (op && /^(>=|<=|!=|==|=|>|<)$/.test(op)) {
      eat();
      const raw = eat();
      if (raw === undefined || raw === ')' || raw === '(') throw new Error(`bad condition "${src}"`);
      const num = /^-?\d/.test(raw);
      seen?.(name, num ? undefined : raw);
      if (num) {
        const n = Number(raw);
        return v => {
          const x = v[name];
          const a = x === true ? 1 : typeof x === 'number' ? x : 0;
          return op === '>=' ? a >= n : op === '<=' ? a <= n : op === '>' ? a > n : op === '<' ? a < n
            : op === '!=' ? a !== n : a === n;
        };
      }
      if (op !== '=' && op !== '==' && op !== '!=') throw new Error(`cannot use ${op} with a word in "${src}"`);
      return v => (op === '!=' ? String(v[name] ?? '') !== raw : String(v[name] ?? '') === raw);
    }
    seen?.(name);
    return v => truthy(v[name]);
  }

  const e = or();
  if (i < tok.length) throw new Error(`cannot read condition "${src}" after "${tok.slice(0, i).join(' ')}"`);
  return e;
}

const cache = new Map<string, Node>();
export function test(src: string, vars: Vars): boolean {
  let f = cache.get(src);
  if (!f) { f = compileExpr(src); cache.set(src, f); }
  return truthy(f(vars));
}

/** "thrill+5, trust_luca-1, saw_camera, plan=run"  ->  effects */
export function parseFx(src: string): Fx[] {
  const out: Fx[] = [];
  for (const part of src.split(',').map(s => s.trim()).filter(Boolean)) {
    let m = /^([A-Za-z_][A-Za-z0-9_]*)\s*([+-])=?\s*(\d+)$/.exec(part);
    if (m) { out.push([m[1], m[2] as '+' | '-', Number(m[3])]); continue; }
    m = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(-?\d+|[A-Za-z_][A-Za-z0-9_]*)$/.exec(part);
    if (m) { out.push([m[1], '=', /^-?\d/.test(m[2]) ? Number(m[2]) : m[2]]); continue; }
    m = /^!([A-Za-z_][A-Za-z0-9_]*)$/.exec(part);
    if (m) { out.push([m[1], '=', 0]); continue; }
    m = /^([A-Za-z_][A-Za-z0-9_]*)$/.exec(part);
    if (m) { out.push([m[1], '=', 1]); continue; }
    throw new Error(`bad effect "${part}"`);
  }
  return out;
}
