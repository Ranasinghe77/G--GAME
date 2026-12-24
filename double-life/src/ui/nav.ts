// Where the app is right now. The screens call these, App listens.
import type { Save } from './store.ts';
export type Screen = { at: 'home' } | { at: 'library' } | { at: 'story'; id: string } | { at: 'shelf' } | { at: 'settings' };
interface Nav { go: (s: Screen) => void; play: (id: string) => void; secret: (fresh: boolean) => void; load: (s: Save) => void }
export const nav: Nav = { go: () => undefined, play: () => undefined, secret: () => undefined, load: () => undefined };
