# Double Life: plan

An offline Android game for one adult player. Three themes: exhibitionism, risky dares, blackmail. The heart of it is a library of long, hand-written interactive novellas, plus Secret Mode, an endless campaign that links them.

## Parts, kept apart

| Part | Where | What |
|---|---|---|
| Story text | `content/stories/cNN/rNN-slug/` | plain text files in our own script format, one folder per story |
| Secret Mode frame | `content/campaign/` | the linking chapters, same script format |
| Engine | `src/engine/` | parser, runtime, conditions. No text, no pictures |
| Artwork | `src/art/` | drawn people and places, generated as vector art from hand-made parts |
| App | `src/ui/`, `src/audio/` | React interface, phone, saves, sound made with WebAudio |
| Tools | `tools/` | validator with word counter and bots, similarity check, packer, APK build |

## Order of work

1. Format, engine, validator, word counter, similarity check. **done first, because everything depends on it**
2. One model story written to the full standard.
3. Helpers write in parallel, each with different categories and the same guide (`docs/WRITING_GUIDE.md`). Every premise is planned centrally in `content/seeds/` so that no two stories share a plot.
4. Meanwhile: early APK, interface, Secret Mode, art.
5. One story in each of the 40 categories, then round after round over all categories.
6. A new APK in `release/` after every 20 stories. Only finished, validated stories are packed.

## Sizes

A story of 13,000 words is about 75 KB of text and 28 KB packed. 1,000 stories are about 28 MB, 2,000 about 56 MB, so one APK under 95 MB is possible. The packer stops the build if the limit is ever passed.

## Quality gates (all automatic, all must pass)

`tools/validate.ts` (format, size, structure, content rules, theme check, bots on every route), `tools/similarity.ts` (shared wording, vocabulary, plots, openings), `tools/campaign-test.ts` (365 chapters of Secret Mode), `tools/screens.mjs` (every screen at phone size).
