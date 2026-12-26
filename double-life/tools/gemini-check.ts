// Source of gemini/check.mjs, see tools/bundle-gemini-check.sh. Also runs from here:
//   node tools/gemini-check.ts --all
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sideCheck } from './side-check.ts';

const here = dirname(fileURLToPath(import.meta.url));
const own = join(here, 'stories'); // next to the bundled file
const home = existsSync(own) ? own : join(here, '..', '..', 'gemini', 'stories');
sideCheck({ home, letter: 'g', usage: 'node check.mjs stories/g001-short-title   or   --all', strict: true, heat: 14 });
