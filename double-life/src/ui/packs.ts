// Loads the compressed story packs. Nothing here ever touches a network: the files are inside the app.
import { inflateSync } from 'fflate';
import type { Story, Theme } from '../engine/types.ts';

export interface Card {
  id: string; v: string; cat: number; title: string; tagline: string; themes: Theme[]; mood: string; setting: string; words: number;
  bg: string; show: [string, string][]; cast: [string, string, string, string, string][];
  endings: [string, string, string, number, string][]; routes: [string, string, string][]; clues: number; chapters: number; echoes: [string, string][];
}
export interface Library { words: number; stories: Card[] }
export type PackedStory = Story & { v: string };

async function pack<T>(name: string): Promise<T> {
  const r = await fetch(`packs/${name}.bin`);
  if (!r.ok) throw new Error(`pack ${name} is missing`);
  return JSON.parse(new TextDecoder().decode(inflateSync(new Uint8Array(await r.arrayBuffer())))) as T;
}

let lib: Library = { words: 0, stories: [] };
let byId = new Map<string, Card>();
export async function loadLibrary() {
  lib = await pack<Library>('index');
  byId = new Map(lib.stories.map(s => [s.id, s]));
  return lib;
}
export const library = () => lib;
export const card = (id: string) => byId.get(id);

const recent = new Map<string, Promise<PackedStory>>();
export function loadStory(id: string): Promise<PackedStory> {
  let p = recent.get(id);
  if (!p) {
    p = pack<PackedStory>(id);
    p.catch(() => recent.delete(id));
    recent.set(id, p);
    if (recent.size > 4) recent.delete(recent.keys().next().value as string);
  }
  return p;
}
export const loadFrame = () => loadStory('campaign');

export const CATEGORIES: string[] = [
  '', 'Open curtains', 'Hotel balconies', 'Rooftop nights', 'Daring dresses', 'Glass elevators', 'The watcher across the street', 'Midnight swims',
  'Modelling for an artist', 'Private photo shoots', 'Burlesque nights', 'Masked balls', 'A secret online persona', 'A private show for one',
  'Anonymous dares by text', 'Secret dare clubs', 'Truth or dare', 'A stranger’s challenge at a bar', 'Dares between rivals', 'Lost bets', 'Casino forfeits',
  'Dares against the clock', 'Party dares', 'Swapped identities', 'Sneaking in where she shouldn’t be', 'Couples’ dares', 'Double or nothing',
  '“I know what you did”', 'Someone saw her', 'The lost phone', 'Her secret persona discovered', 'A blackmailer she trusts', 'A blackmailer she wants',
  'A rival with a secret', 'The perfect bluff', 'Turning the tables', 'Two blackmailers', 'Blackmailing the blackmailer', 'Setting a trap', 'The secret deal', 'The unmasking',
];
export const themeOfCat = (c: number): Theme => (c <= 13 ? 'exhibitionism' : c <= 26 ? 'dares' : 'blackmail');
export const THEME_NAME: Record<Theme, string> = { exhibitionism: 'Exhibitionism', dares: 'Risky dares', blackmail: 'Blackmail' };
