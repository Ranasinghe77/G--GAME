// Everything the app remembers. Stored only on this phone (IndexedDB, with localStorage as a fallback).
import { deflateSync, inflateSync } from 'fflate';
import { useSyncExternalStore } from 'react';
import type { RunState } from '../engine/runtime.ts';
import type { MeterId, Theme } from '../engine/types.ts';
import type { CampaignState } from '../campaign/director.ts';

export interface Settings {
  sound: boolean; heart: boolean; haptics: boolean; music: boolean; timers: boolean;
  size: number; speed: number; themes: Record<Theme, boolean>; pin: string; salt: string; secure: boolean; look: string;
}
export interface Progress {
  ends: Record<string, number>; runs: number; tried: string[]; clues: string[]; routes: string[]; pics: number[]; fav: boolean; last: number; seen: string[];
}
export interface Entry {
  k: 'text' | 'say' | 'act' | 'in' | 'out' | 'missed' | 'call' | 'hang' | 'clue' | 'fx' | 'chapter' | 'note';
  t: string; who?: string; ex?: string; chat?: string; d?: Partial<Record<MeterId, number>>; h?: 1;
}
export interface Msg { me: 0 | 1; who: string; t: string; s: string; k?: 'missed' | 'call' }
export interface Contact { name: string; art: string; outfit: string }
export interface View {
  log: Entry[]; bg: string; show: [string, string][]; chats: Record<string, Msg[]>; order: string[]; unread: string[]; contacts: Record<string, Contact>;
  chat: string; heart: boolean; clues: string[]; from: number;
}
export interface Save {
  at: number; mode: 'story' | 'secret'; story: string; v: string; title: string; chapter: string; count: number; run: RunState; view: View; camp?: CampaignState;
  /** Secret Mode save that stands between two parts */
  next?: boolean;
}
export interface Data {
  name: string; settings: Settings; prog: Record<string, Progress>; saves: Record<string, Save>; since: number;
}

export const blank = (): Data => ({
  name: '', since: Date.now(), prog: {}, saves: {},
  settings: {
    sound: true, heart: true, haptics: true, music: true, timers: true, size: 1, speed: 1,
    themes: { exhibitionism: true, dares: true, blackmail: true }, pin: '', salt: '', secure: false, look: 'h1',
  },
});
export const noProgress = (): Progress => ({ ends: {}, runs: 0, tried: [], clues: [], routes: [], pics: [], fav: false, last: 0, seen: [] });

const KEYS = ['name', 'settings', 'prog', 'since'] as const;
type Key = (typeof KEYS)[number];
/** every save has a record of its own, so that autosaving stays cheap */
const slotKey = (slot: string) => `save:${slot}`;

let db: IDBDatabase | null = null;
function open(): Promise<IDBDatabase | null> {
  return new Promise(res => {
    try {
      const r = indexedDB.open('folio', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch { res(null); }
  });
}
function get(key: string): Promise<string | undefined> {
  if (!db) { try { return Promise.resolve(localStorage.getItem(`folio:${key}`) ?? undefined); } catch { return Promise.resolve(undefined); } }
  return new Promise(res => {
    const r = db!.transaction('kv').objectStore('kv').get(key);
    r.onsuccess = () => res(r.result as string | undefined);
    r.onerror = () => res(undefined);
  });
}
function put(key: string, val: string | null) {
  if (!db) { try { if (val === null) localStorage.removeItem(`folio:${key}`); else localStorage.setItem(`folio:${key}`, val); } catch { /* full */ } return; }
  try { const s = db.transaction('kv', 'readwrite').objectStore('kv'); if (val === null) s.delete(key); else s.put(val, key); } catch { /* closing */ }
}
function saveKeys(): Promise<string[]> {
  if (!db) { try { return Promise.resolve(Object.keys(localStorage).filter(k => k.startsWith('folio:save:')).map(k => k.slice(6))); } catch { return Promise.resolve([]); } }
  return new Promise(res => {
    const r = db!.transaction('kv').objectStore('kv').getAllKeys();
    r.onsuccess = () => res((r.result as string[]).filter(k => String(k).startsWith('save:')));
    r.onerror = () => res([]);
  });
}

let data = blank();
const subs = new Set<() => void>();
const dirty = new Set<Key>();
const dirtySaves = new Set<string>();
let timer = 0;

export function flush() {
  clearTimeout(timer); timer = 0;
  for (const k of dirty) put(k, JSON.stringify(data[k]));
  for (const k of dirtySaves) put(slotKey(k), data.saves[k] ? JSON.stringify(data.saves[k]) : null);
  dirty.clear();
  dirtySaves.clear();
}
export async function loadStore() {
  db = await open();
  const next = blank() as unknown as Record<string, unknown>;
  for (const k of KEYS) {
    const raw = await get(k);
    if (raw === undefined) continue;
    try { next[k] = k === 'settings' ? { ...blank().settings, ...JSON.parse(raw) } : JSON.parse(raw); } catch { /* keep the default */ }
  }
  const saves: Record<string, Save> = {};
  for (const k of await saveKeys()) { try { saves[k.slice(5)] = JSON.parse((await get(k))!) as Save; } catch { /* broken save: leave it out */ } }
  next.saves = saves;
  data = next as unknown as Data;
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);
}

export function putSave(slot: string, save: Save | null) {
  const saves = { ...data.saves };
  if (save) saves[slot] = save; else delete saves[slot];
  data = { ...data, saves };
  dirtySaves.add(slot);
  if (!timer) timer = window.setTimeout(flush, 250);
  subs.forEach(s => s());
}

/** Change something: update('prog', p => ({...p, ...})) */
export function update<K extends Key>(key: K, f: (old: Data[K]) => Data[K]) {
  data = { ...data, [key]: f(data[key]) };
  dirty.add(key);
  if (!timer) timer = window.setTimeout(flush, 250);
  subs.forEach(s => s());
}
export const current = () => data;
export function useData(): Data {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => data);
}
export function progress(id: string, f: (p: Progress) => Progress) {
  update('prog', all => ({ ...all, [id]: f(all[id] ?? noProgress()) }));
}
export const setSetting = <K extends keyof Settings>(k: K, v: Settings[K]) => update('settings', s => ({ ...s, [k]: v }));

export async function wipe() {
  for (const k of Object.keys(data.saves)) dirtySaves.add(k);
  data = blank();
  for (const k of KEYS) dirty.add(k);
  flush();
  subs.forEach(s => s());
}

/** Text backup of name, settings and everything that was found. Open games are not in it. */
export function exportData(): string {
  const d = { folio: 1, name: data.name, since: data.since, prog: data.prog, settings: { ...data.settings, pin: '', salt: '' } };
  let bin = '';
  for (const b of deflateSync(new TextEncoder().encode(JSON.stringify(d)), { level: 9 })) bin += String.fromCharCode(b);
  return `FOLIO1.${btoa(bin)}`;
}
export function importData(text: string): boolean {
  try {
    const raw = atob(text.trim().replace(/^FOLIO1\./, '').replace(/\s+/g, ''));
    const d = JSON.parse(new TextDecoder().decode(inflateSync(Uint8Array.from(raw, c => c.charCodeAt(0))))) as Partial<Data> & { folio?: number };
    if (d.folio !== 1 || typeof d.name !== 'string' || !d.name) return false;
    data = { ...data, name: d.name, since: Number(d.since) || data.since, prog: d.prog ?? {}, settings: { ...data.settings, ...d.settings, pin: data.settings.pin, salt: data.settings.salt } };
    for (const k of KEYS) dirty.add(k);
    flush();
    subs.forEach(s => s());
    return true;
  } catch { return false; }
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const text = `${salt}:${pin}:folio`;
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch {
    let h = 7;
    for (let r = 0; r < 2000; r++) for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i) + r) >>> 0;
    return h.toString(16);
  }
}
