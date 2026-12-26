// Checks Duet's stories.
//   node duet/check.ts duet/stories/d001-short-title
//   node duet/check.ts --all
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sideCheck } from '../double-life/tools/side-check.ts';

const home = join(dirname(fileURLToPath(import.meta.url)), 'stories');
sideCheck({ home, letter: 'd', usage: 'node duet/check.ts duet/stories/d001-short-title   or   --all', strict: false, heat: 0 });
