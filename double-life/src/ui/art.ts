// Puts the drawn people together on the phone: a dressed body is stored as light and regions only,
// so the same drawing can wear any colour and any skin. Heads bring ten moods and a ball mask.
import { hash32 } from '../engine/parse.ts';

type Rect = [number, number, number, number, number, number];
interface Face { s: string; b: string; i: number; c: Record<string, Rect> }
interface Meta { w: number; h: number; top: number; cols: number; rows: number; people: Record<string, Face>; bodies: string[] }
let meta: Meta = { w: 720, h: 900, top: 250, cols: 10, rows: 1, people: {}, bodies: [] };
export async function loadArt() { meta = (await (await fetch('art/art.json')).json()) as Meta; }
export const hasFace = (id: string) => !!meta.people[id];

// ---------------------------------------------------------------- palettes
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
type Lut = Uint8ClampedArray;
function lut(stops: [number, string][]): Lut {
  const out = new Uint8ClampedArray(256 * 3), c = stops.map(s => hex(s[1]).map(v => Math.pow(v / 255, 2.2)));
  for (let i = 0; i < 256; i++) {
    const x = i / 255; let k = 0; while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
    const t = Math.min(1, Math.max(0, (x - stops[k][0]) / (stops[k + 1][0] - stops[k][0])));
    for (let j = 0; j < 3; j++) out[i * 3 + j] = Math.pow(c[k][j] * (1 - t) + c[k + 1][j] * t, 1 / 2.2) * 255;
  }
  return out;
}
const at = [0, 0.2, 0.42, 0.62, 0.82, 1];
const skin = (...c: string[]) => lut(c.map((h, i) => [at[i], h]));
const SKIN: Record<string, Lut> = {
  porcelain: skin('#1b0d1c', '#4a2233', '#a45f58', '#e2ab92', '#f8dcc4', '#fff6e6'), fair: skin('#1b0c1a', '#4b202c', '#a65a4a', '#e2a381', '#f6d2b0', '#fff1d8'),
  peach: skin('#1a0c18', '#4a2128', '#a45c42', '#dfa273', '#f3cd9f', '#ffefd0'), olive: skin('#170b17', '#402023', '#8f5136', '#cd915f', '#ebc18c', '#ffe9c2'),
  tan: skin('#150a15', '#3b1c1f', '#83462b', '#bd7f4c', '#e2b078', '#fcdfb0'), brown: skin('#130914', '#33181c', '#6f3a24', '#a3683c', '#d09a64', '#f6cf9c'),
  deep: skin('#100812', '#29131a', '#552b1f', '#834c30', '#b57c50', '#eebd8a'), ebony: skin('#0c0711', '#1f1019', '#3f2120', '#66392b', '#975f45', '#dda37a'),
};
const METAL = lut([[0, '#1c0f08'], [0.4, '#8a5a1e'], [0.75, '#f0c25a'], [1, '#fffbe0']]);
const cloths = new Map<string, Lut>();
function cloth(h: string): Lut {
  let l = cloths.get(h);
  if (l) return l;
  const c = hex(h).map(v => v / 255), ink = [20 / 255, 10 / 255, 28 / 255], xs = [0, 0.3, 0.62, 0.85, 1];
  l = new Uint8ClampedArray(256 * 3);
  for (let j = 0; j < 3; j++) {
    const s = c[j] * 0.16 + ink[j] * 0.75, hi = 1 - (1 - c[j]) * 0.52, ys = [s * 0.8, s * 0.55 + c[j] * 0.32, c[j], c[j] * 0.55 + hi * 0.45, hi];
    for (let i = 0; i < 256; i++) { const x = i / 255; let k = 0; while (k < 3 && x > xs[k + 1]) k++; l[i * 3 + j] = (ys[k] + (ys[k + 1] - ys[k]) * ((x - xs[k]) / (xs[k + 1] - xs[k]))) * 255; }
  }
  cloths.set(h, l);
  return l;
}

// first cloth, second cloth: dresses, shirts, linings
const W_COL: Record<string, [string, string][]> = {
  evening: [['#a5142f', '#d8b06a'], ['#17131f', '#c9a25c'], ['#14284f', '#cdd3df'], ['#0d5a46', '#d8b06a'], ['#c8a468', '#6d4a20'], ['#54194c', '#d8b06a'], ['#1f1626', '#a5142f']],
  cocktail: [['#0e5f4b', '#17131f'], ['#ad1a34', '#17131f'], ['#1b1723', '#c8a468'], ['#7b2a66', '#17131f'], ['#b9863f', '#17131f'], ['#243b7a', '#17131f']],
  suit: [['#1c2c52', '#e9e1d3'], ['#17141f', '#f0e8da'], ['#e3dac8', '#17141f'], ['#5a1426', '#f0e2d2'], ['#3b3f4d', '#17141f'], ['#123f39', '#efe6d6']],
  open: [['#efe6d6', '#c8a468'], ['#8e1a34', '#c8a468'], ['#17141f', '#c8a468'], ['#115446', '#c8a468'], ['#6e87a8', '#c8a468']],
  leather: [['#17131b', '#e8e0d2'], ['#4a1220', '#17131b'], ['#3a2318', '#e8dcc8'], ['#141c33', '#d9d9e2'], ['#17131b', '#7f1528']],
  coat: [['#c49a63', '#17141f'], ['#17141f', '#e9e1d3'], ['#7a1b2d', '#17141f'], ['#33415c', '#e9e1d3'], ['#0f4a3f', '#e4d3b4']],
  knit: [['#17141f', '#c8a468'], ['#8a2338', '#c8a468'], ['#d9ccb6', '#c8a468'], ['#24415c', '#c8a468'], ['#4c5a3c', '#c8a468']],
  uniform: [['#1b2742', '#17141f'], ['#6a1525', '#17141f'], ['#c3b391', '#1b2030'], ['#22282f', '#6a1525'], ['#123f39', '#17141f']],
  stage: [['#b3122e', '#e9d9f0'], ['#1b1526', '#d9b25f'], ['#6b2f86', '#efe3f4'], ['#c89f45', '#17131f'], ['#0f5f63', '#f0e3cf'], ['#e6dccd', '#a5142f']],
  street: [['#7c1c2c', '#e4d6bd'], ['#27314a', '#dcdce4'], ['#4a5138', '#e6dcc8'], ['#17141f', '#c9c2b4'], ['#a5602c', '#ece2d0']],
};
const M_COL: Record<string, [string, string][]> = {
  evening: [['#15131c', '#f1ebdf'], ['#131c38', '#f1ebdf'], ['#4e1020', '#f1ebdf'], ['#e6ddcb', '#f6f1e6'], ['#0d3a33', '#f1ebdf'], ['#3a1540', '#f1ebdf']],
  cocktail: [['#1c2136', '#eee7da'], ['#15131c', '#8b1a30'], ['#5c4632', '#efe6d6'], ['#2f3b4c', '#17141f'], ['#431424', '#e9e1d3']],
  suit: [['#22304f', '#eae4d8'], ['#17141f', '#eae4d8'], ['#474c59', '#e5e8ee'], ['#5b4632', '#efe6d6'], ['#123f39', '#efe6d6'], ['#3d1a24', '#e9dccb']],
  open: [['#efe8da', '#c8a468'], ['#17141f', '#c8a468'], ['#7c94b2', '#c8a468'], ['#7d1c30', '#c8a468'], ['#b9a88a', '#c8a468'], ['#24503f', '#c8a468']],
  leather: [['#17131b', '#dcd8d0'], ['#3b2316', '#e6dccb'], ['#2a1118', '#17131b'], ['#17131b', '#6f1626'], ['#1b2436', '#d6d9e0']],
  coat: [['#2b2f3b', '#17141f'], ['#b48c58', '#17141f'], ['#17141f', '#d9d2c4'], ['#4c2430', '#e2d6c4'], ['#3c4a3a', '#e2d6c4']],
  knit: [['#17141f', '#c8a468'], ['#28425e', '#c8a468'], ['#6b2230', '#c8a468'], ['#cfc2ab', '#c8a468'], ['#445240', '#c8a468']],
  uniform: [['#1b2742', '#f0ebe0'], ['#22252e', '#f0ebe0'], ['#5c1524', '#17141f'], ['#c9bea6', '#1b2030'], ['#123f39', '#f0ebe0']],
  stage: [['#8c1630', '#eadfc8'], ['#17131f', '#e6dccd'], ['#3b2a70', '#ede4f2'], ['#0f5f56', '#ece0c4'], ['#a97f33', '#17131f']],
  street: [['#2b3042', '#d9d7d2'], ['#4a3a2a', '#e0d7c5'], ['#17141f', '#a9a9b0'], ['#3f4a3a', '#e0d9c8'], ['#6d1f2c', '#ded8cc']],
};

export interface Look { id: string; body: string; c1: string; c2: string }
/** the same person in the same story always wears the same clothes */
export function look(art: string, outfit: string, seed: string, mood = ''): Look {
  const f = meta.people[art], sex = f?.b[0] ?? 'w', table = sex === 'm' ? M_COL : W_COL, o = table[outfit] ? outfit : 'evening', h = hash32(`${seed}|${art}|${outfit}`);
  const [c1, c2] = table[o][h % table[o].length];
  const poses = mood === 'cold' || mood === 'angry' ? ['cross', 'stand'] : ['stand', 'hand', 'stand', 'cross'];
  return { id: art, body: `${f?.b ?? 'w_slim'}_${o}_${poses[(h >>> 7) % poses.length]}`, c1, c2 };
}

// ---------------------------------------------------------------- pictures
const cache = <T>(max: number) => {
  const m = new Map<string, Promise<T>>();
  return (k: string, make: () => Promise<T>): Promise<T> => {
    let v = m.get(k);
    if (v) { m.delete(k); m.set(k, v); return v; }
    v = make(); m.set(k, v); v.catch(() => m.delete(k));
    if (m.size > max) m.delete(m.keys().next().value as string);
    return v;
  };
};
async function bitmap(url: string): Promise<ImageBitmap> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return createImageBitmap(await r.blob());
}
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const heads = cache<ImageBitmap>(6), dressed = cache<HTMLCanvasElement>(8), figures = cache<HTMLCanvasElement>(10), thumbs = cache<HTMLCanvasElement>(80);

async function dress(l: Look, tone: string, size: number): Promise<HTMLCanvasElement> {
  const [main, mask] = await Promise.all([bitmap(`art/b/${l.body}.webp`), bitmap(`art/b/${l.body}m.webp`)]);
  const W = meta.w, H = meta.h - meta.top, w = Math.round(W * size), h = Math.round(H * size), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true })!, half = main.height - H, tall = half * 2 * size;
  g.imageSmoothingQuality = 'high';
  g.drawImage(mask, 0, 0, w, tall); const M = g.getImageData(0, 0, w, h).data;
  g.clearRect(0, 0, w, h); g.drawImage(main, 0, H, W / 2, half, 0, 0, w, tall); const R = g.getImageData(0, 0, w, h).data;
  g.clearRect(0, 0, w, h); g.drawImage(main, 0, 0, W, H, 0, 0, w, h); const I = g.getImageData(0, 0, w, h), D = I.data;
  main.close(); mask.close();
  const S = SKIN[tone] ?? SKIN.olive, A = cloth(l.c1), B = cloth(l.c2);
  for (let i = 0; i < D.length; i += 4) {
    if (!D[i + 3]) continue;
    const t = D[i], k = t * 3, s = M[i], b = M[i + 1], m = M[i + 2], r = R[i] * 0.62 / 255;
    let x = A[k], y = A[k + 1], z = A[k + 2];
    if (b) { const q = b / 255; x += (B[k] - x) * q; y += (B[k + 1] - y) * q; z += (B[k + 2] - z) * q; }
    if (m) { const q = m / 255, n = Math.min(255, Math.round(t * 1.35 + 30)) * 3; x += (METAL[n] - x) * q; y += (METAL[n + 1] - y) * q; z += (METAL[n + 2] - z) * q; }
    if (s) { const q = s / 255; x += (S[k] - x) * q; y += (S[k + 1] - y) * q; z += (S[k + 2] - z) * q; }
    D[i] = 255 - (255 - x) * (1 - r * 0.624); D[i + 1] = 255 - (255 - y) * (1 - r * 0.831); D[i + 2] = 255 - (255 - z) * (1 - r);
  }
  g.putImageData(I, 0, 0);
  return c;
}

async function person(l: Look, mood: string, masked: boolean, size: number, body: (f: Face) => Promise<HTMLCanvasElement>): Promise<HTMLCanvasElement> {
  const f = meta.people[l.id];
  if (!f) throw new Error(`no picture of ${l.id}`);
  const [torso, head] = await Promise.all([body(f), heads(l.id, () => bitmap(`art/p/${l.id}.webp`))]);
  const w = Math.round(meta.w * size), h = Math.round(meta.h * size), c = canvas(w, h), g = c.getContext('2d')!, tmp = canvas(meta.w, meta.h), q = tmp.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const put = (k: string, replace: boolean) => { const r = f.c[k]; if (!r) return; if (replace) q.clearRect(r[4], r[5], r[2], r[3]); q.drawImage(head, r[0], r[1], r[2], r[3], r[4], r[5], r[2], r[3]); };
  put('calm', false); if (mood !== 'calm') put(mood, true); if (masked) put('mask', false);
  g.drawImage(torso, 0, Math.round(meta.top * size)); g.drawImage(tmp, 0, 0, w, h); // the head is put together in full size: no seams
  return c;
}
/** the whole person, 720 x 900 */
export function figure(l: Look, mood: string, masked: boolean): Promise<HTMLCanvasElement> {
  return figures(`${l.id}|${l.body}|${l.c1}|${l.c2}|${mood}|${masked}`, () => person(l, mood, masked, 1, f => dressed(`${l.body}|${l.c1}|${l.c2}|${f.s}`, () => dress(l, f.s, 1))));
}
// covers are put together small from the start, and one after the other, so that a list of them never blocks a finger
export const SMALL: [number, number] = [216, 270];
let line: Promise<unknown> = Promise.resolve();
export function smallFigure(l: Look, mood: string, masked: boolean, wanted: () => boolean = () => true): Promise<HTMLCanvasElement> {
  return thumbs(`${l.id}|${l.body}|${l.c1}|${l.c2}|${mood}|${masked}`, () => {
    const next = line.then(() => new Promise(r => setTimeout(r, 0))).then(() => {
      if (!wanted()) throw new Error('scrolled away');
      return person(l, mood, masked, SMALL[0] / meta.w, f => dress(l, f.s, SMALL[0] / meta.w));
    });
    line = next.catch(() => undefined);
    return next;
  });
}

/** CSS for a round portrait out of the big sheet of faces */
export function faceStyle(id: string): { backgroundImage: string; backgroundSize: string; backgroundPosition: string } | null {
  const f = meta.people[id];
  if (!f) return null;
  const x = f.i % meta.cols, y = Math.floor(f.i / meta.cols);
  return {
    backgroundImage: 'url(art/faces.webp)', backgroundSize: `${meta.cols * 100}% ${meta.rows * 100}%`,
    backgroundPosition: `${meta.cols > 1 ? (x / (meta.cols - 1)) * 100 : 0}% ${meta.rows > 1 ? (y / (meta.rows - 1)) * 100 : 0}%`,
  };
}
export const place = (id: string) => `art/bg/${id}.webp`;
export const placeSmall = (id: string) => `art/bs/${id}.webp`;
