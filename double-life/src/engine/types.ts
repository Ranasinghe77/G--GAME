// The shape of a compiled story. The parser produces it, the runtime plays it,
// the tools check it and the app ships it. No story text and no artwork here.

export type MeterId = 'thrill' | 'exposure' | 'reputation' | 'leverage';
export const METERS: MeterId[] = ['thrill', 'exposure', 'reputation', 'leverage'];

export type Theme = 'exhibitionism' | 'dares' | 'blackmail';
export const THEMES: Theme[] = ['exhibitionism', 'dares', 'blackmail'];

export type Value = string | number | boolean;

/** [variable, operator, value]. Operators: '+', '-', '='. */
export type Fx = [string, '+' | '-' | '=', string | number];

export interface Cast {
  id: string;
  name: string;
  age: number;
  /** id in the art catalogue, or '-' for a voice or number that is never seen */
  art: string;
  outfit: string;
  role: string;
  motive?: string;
  secret?: string; 
  /** the same person under another name; kept out of the lists, because that is a twist */
  alias?: string;
}

export interface Clue { id: string; title: string; text: string }
export interface Ending { id: string; title: string; kind: string; hidden: boolean; text: string }
export interface Route { id: string; title: string; text: string }
export interface Twist { node: string; text: string; planted: string[] }

export interface Chapter {
  n: string;
  title: string;
  bg: string;
  show: [string, string][];
}

export interface Opt {
  id: string;
  /** text shown on the button */
  t: string;
  /** say = spoken line, msg = chat message, do = action */
  k: 'say' | 'msg' | 'do';
  c?: string;
  fx?: Fx[];
  /** block that runs after the pick */
  b: number;
}

export type Op =
  | ['n', string]
  | ['d', string, string, string]
  | ['t', string]
  | ['i', string, string]
  | ['o', string]
  | ['m', string]
  | ['r', string]
  | ['u']
  | ['b', string]
  | ['s', [string, string][]]
  | ['c', string]
  | ['h', string]
  | ['p', number]
  | ['x', Fx[]]
  | ['g', string]
  | ['e', string]
  | ['q', string, number, Opt[]]
  | ['f', [string, number][]];

export interface Story {
  id: string;
  cat: number;
  title: string;
  tagline: string;
  themes: Theme[];
  mood: string;
  setting: string;
  meters: Record<MeterId, number>;
  vary: Record<string, string[]>;
  cast: Cast[];
  clues: Clue[];
  endings: Ending[];
  routes: Route[];
  chapters: Chapter[];
  /** label -> [block, chapter index, route id or ''] */
  nodes: Record<string, [number, number, string]>;
  blocks: Op[][];
  start: string;
  /** entry labels of the Secret Mode material: hook and echoes, with a condition */
  hook: string;
  echoes: [string, string][];
}

/** Notes used only by the tools (index, similarity, twist checks). Never shipped. */
export interface Notes {
  premise: string;
  opening: string;
  twists: Twist[];
}

export const EXPRESSIONS = [
  'calm', 'smile', 'smirk', 'cold', 'angry', 'worried', 'shocked', 'soft', 'sad', 'intense',
] as const;

export const OUTFITS = [
  'evening', 'cocktail', 'suit', 'open', 'leather', 'coat', 'knit', 'uniform', 'stage', 'street',
] as const;

export const SOUNDS = [
  'ring', 'door', 'glass', 'camera', 'rain', 'steps', 'lock', 'lift', 'crowd', 'thunder',
  'engine', 'splash', 'applause', 'click', 'knock', 'paper', 'train', 'chip',
] as const;
