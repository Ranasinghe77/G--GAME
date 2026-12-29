# Progress

Written by `tools/finish.sh` after every story. A new session can resume from here.

- Finished stories: **244** (goal 1,000)
- Words in finished stories: **5,346,148** (counted by `tools/validate.ts`, player-visible text only)
- Shortest story: 12,098 words. Longest: 34,865 words.

## Where things stand (kept by hand in docs/NOTES.md)

- **Writing goes on since 27 December, at the owner's word: main stories, without a pause, target 1,000 for now.** The app is put together later, when the owner says so. No release before that.
- **Ten times harder** (the owner, 27 December): more humiliation, exposure, blackmail and scale. Chapter 4a of the guide. New stories need 20 pressure words per 1,000 in every chapter.
- **No house outline any more.** 39 of the first 117 stories share one outline (three shared chapters, three routes, three to four exits each). The validator now allows no outline more than ten times.
- Side collections, counted apart and never mixed with the main stories: `duet/` (Claude Duet, on `main`, working name "Side Stories") and `gemini/` (branch `gemini-stories`, never merge it, use `bash tools/take-gemini.sh`, working name "Wild Cards").
- Duet on 27 December: 104 stories, all pass.
- Gemini on 27 December: g001 to g035 refused. g036 to g038 good. g039 to g110 pass the checker, but late samples (g088) are overwritten and stop just above the minimum: read before use. Gemini is out of quota until about 2 January.
- The owner wants a short update after every finished story.

## Instructions of the player from 24 December

- The first round was far too mild. From round 2 on every chapter puts her on display and it costs her something: rules in chapters 4 and 5 of the guide, checked by the validator. Hard limits unchanged. Round 1 gets sharpened later.
- All drawn art is deleted, none is ever made again. Only existing 3D, cartoon or anime pictures from the internet may be used, never photographs (`DECISIONS.md`, 12). Stories come first.

## How to resume

1. Read `docs/WRITING_GUIDE.md`. Premises that are not written yet are in `content/seeds/`.
2. The next story is the lowest round that is missing in the table below.
3. Write it, then run `bash tools/finish.sh content/stories/cNN/rNN-slug`. It validates, compares, indexes, commits and pushes.
4. Releases wait until the owner asks for them (`npm run apk`, then commit `release/`).

## Stories per category

| # | Category | Theme | Stories | Words | Rounds done |
|---|---|---|---|---|---|
| 1 | Open curtains | exhibitionism | 7 | 160,146 | 01 02 03 04 05 06 07 |
| 2 | Hotel balconies | exhibitionism | 7 | 152,934 | 01 02 03 04 05 06 07 |
| 3 | Rooftop nights | exhibitionism | 7 | 150,653 | 01 02 03 04 05 06 07 |
| 4 | Daring dresses | exhibitionism | 7 | 147,920 | 01 02 03 04 05 06 07 |
| 5 | Glass elevators | exhibitionism | 6 | 115,211 | 01 02 03 04 05 06 |
| 6 | The watcher across the street | exhibitionism | 6 | 117,102 | 01 02 03 04 05 06 |
| 7 | Midnight swims | exhibitionism | 6 | 127,610 | 01 02 03 04 05 06 |
| 8 | Modelling for an artist | exhibitionism | 6 | 120,781 | 01 02 03 04 05 06 |
| 9 | Private photo shoots | exhibitionism | 6 | 130,328 | 01 02 03 04 05 06 |
| 10 | Burlesque nights | exhibitionism | 6 | 132,098 | 01 02 03 04 05 06 |
| 11 | Masked balls | exhibitionism | 6 | 128,490 | 01 02 03 04 05 06 |
| 12 | A secret online persona | exhibitionism | 6 | 127,945 | 01 02 03 04 05 06 |
| 13 | A private show for one | exhibitionism | 6 | 134,418 | 01 02 03 04 05 06 |
| 14 | Anonymous dares by text | dares | 6 | 122,496 | 01 02 03 04 05 06 |
| 15 | Secret dare clubs | dares | 6 | 119,392 | 01 02 03 04 05 06 |
| 16 | Truth or dare | dares | 6 | 115,746 | 01 02 03 04 05 06 |
| 17 | A stranger's challenge at a bar | dares | 6 | 118,308 | 01 02 03 04 05 06 |
| 18 | Dares between rivals | dares | 6 | 121,549 | 01 02 03 04 05 06 |
| 19 | Lost bets | dares | 6 | 125,183 | 01 02 03 04 05 06 |
| 20 | Casino forfeits | dares | 6 | 132,240 | 01 02 03 04 05 06 |
| 21 | Dares against the clock | dares | 6 | 126,747 | 01 02 03 04 05 06 |
| 22 | Party dares | dares | 6 | 132,485 | 01 02 03 04 05 06 |
| 23 | Swapped identities | dares | 6 | 136,967 | 01 02 03 04 05 06 |
| 24 | Sneaking in where she shouldn't be | dares | 6 | 136,068 | 01 02 03 04 05 06 |
| 25 | Couples' dares | dares | 6 | 133,432 | 01 02 03 04 05 06 |
| 26 | Double or nothing | dares | 6 | 139,573 | 01 02 03 04 05 06 |
| 27 | "I know what you did" | blackmail | 6 | 127,613 | 01 02 03 04 05 06 |
| 28 | Someone saw her | blackmail | 6 | 125,012 | 01 02 03 04 05 06 |
| 29 | The lost phone | blackmail | 6 | 127,309 | 01 02 03 04 05 06 |
| 30 | Her secret persona discovered | blackmail | 6 | 131,858 | 01 02 03 04 05 06 |
| 31 | A blackmailer she trusts | blackmail | 6 | 132,844 | 01 02 03 04 05 06 |
| 32 | A blackmailer she wants | blackmail | 6 | 134,549 | 01 02 03 04 05 06 |
| 33 | A rival with a secret | blackmail | 6 | 141,784 | 01 02 03 04 05 06 |
| 34 | The perfect bluff | blackmail | 6 | 137,663 | 01 02 03 04 05 06 |
| 35 | Turning the tables | blackmail | 6 | 143,007 | 01 02 03 04 05 06 |
| 36 | Two blackmailers | blackmail | 6 | 144,732 | 01 02 03 04 05 06 |
| 37 | Blackmailing the blackmailer | blackmail | 6 | 143,411 | 01 02 03 04 05 06 |
| 38 | Setting a trap | blackmail | 6 | 144,300 | 01 02 03 04 05 06 |
| 39 | The secret deal | blackmail | 6 | 154,755 | 01 02 03 04 05 06 |
| 40 | The unmasking | blackmail | 6 | 151,489 | 01 02 03 04 05 06 |
