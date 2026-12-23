// The cast of drawn people. Traits only: figure.ts turns them into pictures.
export type Sex = 'm' | 'w';
export type Skin = 'porcelain' | 'fair' | 'peach' | 'olive' | 'tan' | 'brown' | 'deep' | 'ebony';
export type HairColor = 'black' | 'espresso' | 'brown' | 'chestnut' | 'auburn' | 'copper' | 'honey' | 'blond' | 'platinum' | 'pepper' | 'silver' | 'white' | 'plum';
export type Beard = 'none' | 'stubble' | 'short' | 'full' | 'goatee' | 'moustache';
export type Build = 'slim' | 'athletic' | 'broad' | 'soft' | 'curvy' | 'petite' | 'tall';

export interface Person {
  id: string;
  sex: Sex;
  age: number;
  skin: Skin;
  hair: string;
  color: HairColor;
  beard: Beard;
  build: Build;
  /** face shape: jaw width, face length, nose length, nose width, lip fullness, eye size, brow weight, eye tilt (-1..1) */
  f: [number, number, number, number, number, number, number, number];
  eyes: string;
  extra: string[];
}

const p = (
  id: string, age: number, skin: Skin, hair: string, color: HairColor, beard: Beard, build: Build, eyes: string,
  f: Person['f'], ...extra: string[]
): Person => ({ id, sex: id[0] as Sex, age, skin, hair, color, beard, build, eyes, f, extra });

export const PEOPLE: Person[] = [
  // ---- men ----
  p('m01', 34, 'olive', 'slick', 'black', 'stubble', 'athletic', 'brown', [0.2, 0.1, 0.1, 0, 0, 0, 0.4, 0]),
  p('m02', 41, 'fair', 'sidepart', 'pepper', 'none', 'tall', 'grey', [0, 0.4, 0.3, -0.2, -0.4, -0.2, 0, -0.1]),
  p('m03', 29, 'ebony', 'fade', 'black', 'none', 'athletic', 'dark', [0.3, 0, 0, 0.5, 0.6, 0.2, 0.2, 0.2]),
  p('m04', 37, 'tan', 'wavy', 'espresso', 'short', 'broad', 'dark', [0.4, 0, 0.2, 0.2, 0.1, 0, 0.6, 0]),
  p('m05', 31, 'porcelain', 'tousled', 'copper', 'none', 'slim', 'green', [-0.4, 0.2, 0.1, -0.2, -0.1, 0.3, -0.2, 0.1], 'freckles'),
  p('m06', 52, 'peach', 'swept', 'silver', 'none', 'tall', 'blue', [0.1, 0.3, 0.3, 0, -0.3, -0.2, 0.2, -0.2]),
  p('m07', 33, 'brown', 'wavy', 'black', 'stubble', 'slim', 'dark', [-0.1, 0.1, 0.2, 0.1, 0.2, 0.4, 0.5, 0.1]),
  p('m08', 45, 'deep', 'bald', 'black', 'goatee', 'broad', 'dark', [0.5, 0, 0, 0.5, 0.4, -0.1, 0.1, 0]),
  p('m09', 28, 'peach', 'quiff', 'blond', 'none', 'athletic', 'blue', [0.1, 0, -0.1, -0.1, 0.1, 0.2, 0, 0]),
  p('m10', 39, 'fair', 'buzz', 'brown', 'stubble', 'broad', 'grey', [0.6, 0, 0.1, 0.2, -0.3, -0.3, 0.2, -0.2], 'scar'),
  p('m11', 30, 'peach', 'curtain', 'black', 'none', 'slim', 'dark', [-0.3, 0, -0.2, 0, 0.1, -0.1, 0, 0.4]),
  p('m12', 47, 'olive', 'swept', 'pepper', 'short', 'athletic', 'hazel', [0.3, 0.1, 0.3, 0.1, -0.1, 0, 0.5, 0]),
  p('m13', 35, 'ebony', 'locs', 'black', 'short', 'tall', 'dark', [0.1, 0.3, 0, 0.4, 0.5, 0.1, 0, 0.1]),
  p('m14', 26, 'olive', 'curls', 'espresso', 'none', 'slim', 'brown', [-0.4, -0.1, 0, 0, 0.3, 0.5, 0.2, 0.1]),
  p('m15', 58, 'fair', 'receding', 'white', 'full', 'soft', 'blue', [0.4, 0, 0.2, 0.3, -0.2, -0.1, 0.4, -0.2], 'glasses'),
  p('m16', 32, 'tan', 'bun', 'brown', 'full', 'athletic', 'green', [0.2, 0.2, 0.1, 0.1, 0.1, 0, 0.3, 0]),
  p('m17', 36, 'porcelain', 'slick', 'black', 'none', 'tall', 'ice', [-0.2, 0.5, 0.2, -0.3, -0.3, 0, -0.1, 0.2]),
  p('m18', 43, 'brown', 'sidepart', 'black', 'moustache', 'soft', 'dark', [0.2, -0.1, 0.1, 0.3, 0.1, 0.1, 0.5, 0], 'glasses'),
  p('m19', 27, 'deep', 'twists', 'black', 'none', 'slim', 'brown', [-0.2, 0, -0.1, 0.4, 0.6, 0.4, 0, 0.2], 'earring'),
  p('m20', 49, 'tan', 'receding', 'pepper', 'stubble', 'broad', 'dark', [0.6, -0.1, 0.4, 0.3, -0.1, -0.3, 0.6, -0.1]),
  p('m21', 30, 'fair', 'wavy', 'honey', 'stubble', 'athletic', 'hazel', [0.1, 0.1, 0, 0, 0.2, 0.1, 0.1, 0]),
  p('m22', 38, 'peach', 'slick', 'espresso', 'none', 'slim', 'dark', [-0.2, 0.2, 0, 0, -0.1, -0.1, 0.1, 0.5], 'glasses'),
  p('m23', 55, 'deep', 'fade', 'silver', 'short', 'tall', 'dark', [0.2, 0.2, 0.1, 0.4, 0.3, 0, 0.2, 0]),
  p('m24', 29, 'olive', 'undercut', 'black', 'none', 'athletic', 'green', [0.1, 0.1, 0.1, 0, 0.2, 0.2, 0.4, 0.3], 'tattoo'),
  p('m25', 42, 'fair', 'tousled', 'auburn', 'short', 'broad', 'blue', [0.4, 0, 0.1, 0.2, 0, 0, 0.1, 0]),
  p('m26', 33, 'brown', 'quiff', 'black', 'short', 'athletic', 'brown', [0.2, 0, 0.1, 0.1, 0.3, 0.2, 0.6, 0.1]),
  p('m27', 61, 'olive', 'swept', 'white', 'moustache', 'tall', 'dark', [0, 0.4, 0.4, 0.1, -0.2, -0.2, 0.4, -0.2]),
  p('m28', 35, 'peach', 'long', 'platinum', 'none', 'slim', 'ice', [-0.3, 0.4, 0.1, -0.2, 0, 0.1, -0.3, 0.2]),
  p('m29', 40, 'tan', 'buzz', 'black', 'goatee', 'athletic', 'brown', [0.3, 0.1, 0, 0.2, 0.2, 0, 0.3, 0.1], 'tattoo'),
  p('m30', 26, 'fair', 'curls', 'brown', 'none', 'soft', 'blue', [0, -0.3, -0.2, 0.1, 0.2, 0.5, 0, 0], 'glasses'),
  p('m31', 44, 'porcelain', 'sidepart', 'copper', 'moustache', 'tall', 'grey', [-0.1, 0.4, 0.3, -0.1, -0.3, -0.1, 0, 0]),
  p('m32', 31, 'ebony', 'bald', 'black', 'full', 'broad', 'dark', [0.4, 0.1, 0, 0.5, 0.5, 0, 0.2, 0.1], 'earring'),
  p('m33', 36, 'olive', 'long', 'espresso', 'stubble', 'athletic', 'brown', [0.1, 0.3, 0.2, 0, 0.2, 0.1, 0.4, 0]),
  p('m34', 50, 'peach', 'swept', 'pepper', 'none', 'slim', 'dark', [-0.1, 0.1, 0, 0.1, -0.2, -0.2, 0, 0.4]),
  p('m35', 28, 'brown', 'curls', 'black', 'none', 'athletic', 'hazel', [0, 0, 0, 0.2, 0.4, 0.4, 0.3, 0.2]),
  p('m36', 46, 'tan', 'eyepatch', 'pepper', 'stubble', 'broad', 'dark', [0.4, 0.1, 0.3, 0.2, 0, -0.1, 0.4, 0], 'eyepatch', 'scar'),
  // ---- women ----
  p('w01', 32, 'porcelain', 'bob', 'black', 'none', 'slim', 'grey', [-0.1, 0.1, 0, -0.2, 0.3, 0.2, 0.2, 0.3]),
  p('w02', 29, 'deep', 'afro', 'black', 'none', 'curvy', 'dark', [0, 0, 0, 0.4, 0.6, 0.4, 0.1, 0.2]),
  p('w03', 45, 'fair', 'chignon', 'silver', 'none', 'tall', 'blue', [0, 0.3, 0.2, 0, -0.1, 0, 0, 0.1]),
  p('w04', 27, 'olive', 'waves', 'espresso', 'none', 'curvy', 'brown', [0, 0, 0.1, 0, 0.5, 0.3, 0.4, 0.2]),
  p('w05', 35, 'peach', 'straight', 'black', 'none', 'petite', 'dark', [-0.2, -0.1, -0.2, 0, 0.2, 0, 0, 0.5]),
  p('w06', 38, 'fair', 'waves', 'copper', 'none', 'tall', 'green', [-0.1, 0.2, 0, -0.1, 0.2, 0.2, 0, 0.1], 'freckles'),
  p('w07', 30, 'brown', 'braid', 'black', 'none', 'slim', 'dark', [-0.1, 0.1, 0.1, 0.1, 0.4, 0.5, 0.5, 0.2]),
  p('w08', 52, 'tan', 'pixie', 'pepper', 'none', 'athletic', 'hazel', [0.2, 0, 0.2, 0.1, 0, 0, 0.3, 0]),
  p('w09', 26, 'peach', 'ponytail', 'blond', 'none', 'athletic', 'blue', [0, 0, -0.2, -0.1, 0.1, 0.3, 0, 0.1]),
  p('w10', 33, 'ebony', 'shaved', 'black', 'none', 'tall', 'dark', [0, 0.2, 0, 0.4, 0.6, 0.3, 0, 0.3], 'earring'),
  p('w11', 41, 'olive', 'fringe', 'chestnut', 'none', 'slim', 'brown', [-0.1, 0.1, 0.2, 0, 0.1, 0.1, 0.3, 0]),
  p('w12', 28, 'fair', 'fingerwaves', 'platinum', 'none', 'curvy', 'ice', [-0.1, -0.1, -0.1, -0.1, 0.4, 0.3, 0, 0.2], 'beautymark'),
  p('w13', 36, 'deep', 'boxbraids', 'black', 'none', 'athletic', 'brown', [0.1, 0.1, 0, 0.3, 0.5, 0.2, 0.2, 0.2]),
  p('w14', 58, 'porcelain', 'bob', 'white', 'none', 'slim', 'grey', [-0.1, 0.3, 0.2, -0.1, -0.2, -0.1, 0, 0], 'glasses'),
  p('w15', 31, 'tan', 'curls', 'auburn', 'none', 'curvy', 'green', [0, 0, 0, 0.1, 0.5, 0.4, 0.2, 0.2]),
  p('w16', 34, 'peach', 'bun', 'espresso', 'none', 'petite', 'dark', [-0.2, -0.2, -0.1, 0, 0.3, 0.2, 0.1, 0.4], 'glasses'),
  p('w17', 27, 'brown', 'waves', 'black', 'none', 'curvy', 'hazel', [0, 0, 0.1, 0.1, 0.6, 0.5, 0.4, 0.3], 'beautymark'),
  p('w18', 40, 'ebony', 'headwrap', 'black', 'none', 'tall', 'dark', [0, 0.2, 0, 0.3, 0.5, 0.2, 0.1, 0.2], 'earring'),
  p('w19', 30, 'fair', 'pixie', 'plum', 'none', 'slim', 'green', [-0.3, 0, -0.1, -0.2, 0.2, 0.5, 0.1, 0.2], 'tattoo'),
  p('w20', 48, 'olive', 'chignon', 'espresso', 'none', 'curvy', 'dark', [0.1, 0.1, 0.3, 0.1, 0.2, 0, 0.4, 0]),
  p('w21', 26, 'porcelain', 'braid', 'copper', 'none', 'petite', 'blue', [-0.3, -0.1, -0.2, -0.1, 0.2, 0.5, -0.1, 0.1], 'freckles'),
  p('w22', 37, 'tan', 'straight', 'chestnut', 'none', 'tall', 'brown', [0, 0.3, 0.1, 0, 0.3, 0.1, 0.2, 0.1]),
  p('w23', 43, 'deep', 'bun', 'black', 'none', 'slim', 'dark', [-0.1, 0.2, 0.1, 0.2, 0.3, 0.1, 0.1, 0.1]),
  p('w24', 29, 'peach', 'fringe', 'black', 'none', 'slim', 'dark', [-0.2, 0, -0.2, 0.1, 0.4, 0.1, 0, 0.5]),
  p('w25', 33, 'fair', 'curls', 'honey', 'none', 'curvy', 'hazel', [0.1, -0.1, 0, 0, 0.3, 0.3, 0.1, 0]),
  p('w26', 62, 'olive', 'waves', 'silver', 'none', 'tall', 'dark', [0, 0.2, 0.3, 0.1, 0, 0, 0.3, 0]),
  p('w27', 28, 'brown', 'ponytail', 'espresso', 'none', 'athletic', 'brown', [0.1, 0, 0, 0.1, 0.4, 0.3, 0.4, 0.2], 'scar'),
  p('w28', 35, 'porcelain', 'straight', 'platinum', 'none', 'tall', 'ice', [-0.2, 0.4, 0.1, -0.2, 0, 0, -0.2, 0.2]),
  p('w29', 39, 'tan', 'bob', 'auburn', 'none', 'athletic', 'hazel', [0.2, 0, 0.1, 0.1, 0.2, 0.1, 0.3, 0.1]),
  p('w30', 31, 'ebony', 'curls', 'black', 'none', 'slim', 'dark', [-0.1, 0.1, 0, 0.3, 0.6, 0.4, 0.1, 0.3]),
];

/** Looks the player can pick for herself. Stories never describe her hair, skin or eyes. */
export const HEROINES: Person[] = [
  { ...p('w01', 24, 'fair', 'waves', 'espresso', 'none', 'athletic', 'green', [-0.1, 0, -0.1, -0.1, 0.4, 0.4, 0.2, 0.2]), id: 'h1' },
  { ...p('w01', 24, 'olive', 'bob', 'black', 'none', 'slim', 'brown', [-0.1, 0, 0, 0, 0.4, 0.4, 0.3, 0.2]), id: 'h2' },
  { ...p('w01', 24, 'deep', 'curls', 'black', 'none', 'curvy', 'dark', [0, 0, 0, 0.3, 0.6, 0.4, 0.2, 0.2]), id: 'h3' },
  { ...p('w01', 24, 'porcelain', 'waves', 'copper', 'none', 'slim', 'blue', [-0.2, 0, -0.1, -0.1, 0.3, 0.4, 0, 0.1], 'freckles'), id: 'h4' },
  { ...p('w01', 24, 'peach', 'straight', 'black', 'none', 'slim', 'dark', [-0.2, 0, -0.2, 0, 0.4, 0.2, 0.1, 0.5]), id: 'h5' },
  { ...p('w01', 24, 'brown', 'waves', 'black', 'none', 'athletic', 'hazel', [0, 0, 0, 0.1, 0.5, 0.5, 0.4, 0.2]), id: 'h6' },
  { ...p('w01', 24, 'peach', 'ponytail', 'blond', 'none', 'athletic', 'blue', [0, 0, -0.1, -0.1, 0.3, 0.4, 0.1, 0.1]), id: 'h7' },
  { ...p('w01', 24, 'ebony', 'boxbraids', 'black', 'none', 'tall', 'dark', [0, 0.1, 0, 0.3, 0.6, 0.4, 0.1, 0.3]), id: 'h8' },
];

const HAIR_WORDS: Record<string, string> = {
  slick: 'slicked-back', sidepart: 'side-parted', fade: 'close-cropped', wavy: 'wavy', tousled: 'tousled', swept: 'swept-back',
  bald: 'shaved head', quiff: 'styled quiff', buzz: 'buzz-cut', curtain: 'curtain-parted', locs: 'shoulder-length locs', curls: 'curly',
  receding: 'thinning', bun: 'tied-up', twists: 'short twists', undercut: 'undercut', long: 'long loose', eyepatch: 'swept-back',
  bob: 'sleek bob', afro: 'full afro', chignon: 'low chignon', waves: 'long wavy', straight: 'long straight', braid: 'long side braid',
  pixie: 'pixie cut', ponytail: 'high ponytail', shaved: 'close-shaved', fringe: 'shoulder-length with a fringe', fingerwaves: '1920s finger waves',
  boxbraids: 'box braids', headwrap: 'silk headwrap',
};
export function describe(x: Person): string {
  const hair = x.hair === 'bald' ? 'shaved head' : x.hair === 'headwrap' ? 'silk headwrap' : `${x.color === 'pepper' ? 'salt-and-pepper' : x.color} ${HAIR_WORDS[x.hair] ?? x.hair} hair`;
  const beard = x.beard === 'none' ? '' : `, ${x.beard === 'short' ? 'short beard' : x.beard === 'full' ? 'full beard' : x.beard}`;
  const extra = x.extra.length ? `, ${x.extra.map(e => (e === 'beautymark' ? 'beauty mark' : e)).join(', ')}` : '';
  return `looks about ${x.age}, ${x.skin} skin, ${hair}${beard}, ${x.build}${extra}`;
}
