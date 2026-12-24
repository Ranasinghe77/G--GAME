// Everything the app remembers. Stored only on this phone (IndexedDB, with localStorage as a fallback).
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
}
export interface Data {
  name: string; settings: Settings; prog: Record<string, Progress>; saves: Record<string, Save>; camp: CampaignState | null; since: number;
}

export const blank = (): Data => ({
  name: '', since: Date.now(), prog: {}, saves: {}, camp: null,
  settings: {
    sound: true, heart: true, haptics: true, music: true, timers: true, size: 1, speed: 1,
    themes: { exhibitionism: true, dares: true, blackmail: true }, pin: '', salt: '', secure: false, look: 'h1',
  },
});
export const noProgress = (): Progress => ({ ends: {}, runs: 0, tried: [], clues: [], routes: [], pics: [], fav: false, last: 0, seen: [] });

const KEYS = ['name', 'settings', 'prog', 'saves', 'camp', 'since'] as const;
type Key = (typeof KEYS)[number];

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
function get(key: Key): Promise<string | undefined> {
  if (!db) { try { return Promise.resolve(localStorage.getItem(`folio:${key}`) ?? undefined); } catch { return Promise.resolve(undefined); } }
  return new Promise(res => {
    const r = db!.transaction('kv').objectStore('kv').get(key);
    r.onsuccess = () => res(r.result as string | undefined);
    r.onerror = () => res(undefined);
  });
}
function put(key: Key, val: string) {
  if (!db) { try { localStorage.setItem(`folio:${key}`, val); } catch { /* full */ } return; }
  try { db.transaction('kv', 'readwrite').objectStore('kv').put(val, key); } catch { /* closing */ }
}

let data = blank();
const subs = new Set<() => void>();
const dirty = new Set<Key>();
let timer = 0;

export function flush() {
  clearTimeout(timer); timer = 0;
  for (const k of dirty) put(k, JSON.stringify(data[k]));
  dirty.clear();
}
export async function loadStore() {
  db = await open();
  const next = blank() as unknown as Record<string, unknown>;
  for (const k of KEYS) {
    const raw = await get(k);
    if (raw === undefined) continue;
    try { next[k] = k === 'settings' ? { ...blank().settings, ...JSON.parse(raw) } : JSON.parse(raw); } catch { /* keep the default */ }
  }
  data = next as unknown as Data;
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);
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
  data = blank();
  for (const k of KEYS) dirty.add(k);
  flush();
  subs.forEach(s => s());
}

/** Text backup, so that saves can move to another phone or survive a reinstall. */
export const exportData = () => JSON.stringify({ folio: 1, ...data, settings: { ...data.settings, pin: '', salt: '' } });
export function importData(text: string): boolean {
  try {
    const d = JSON.parse(text) as Data & { folio?: number };
    if (d.folio !== 1 || typeof d.name !== 'string') return false;
    data = { ...blank(), ...Object.fromEntries(KEYS.map(k => [k, d[k]])), settings: { ...blank().settings, ...d.settings, pin: data.settings.pin, salt: data.settings.salt } } as Data;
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
