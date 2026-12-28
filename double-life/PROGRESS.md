# Progress

Written by `tools/finish.sh` after every story. A new session can resume from here.

- Finished stories: **200** (goal 1,000)
- Words in finished stories: **4,082,282** (counted by `tools/validate.ts`, player-visible text only)
- Shortest story: 12,098 words. Longest: 30,062 words.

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
| 1 | Open curtains | exhibitionism | 5 | 102,023 | 01 02 03 04 05 |
| 2 | Hotel balconies | exhibitionism | 5 | 96,627 | 01 02 03 04 05 |
| 3 | Rooftop nights | exhibitionism | 5 | 92,259 | 01 02 03 04 05 |
| 4 | Daring dresses | exhibitionism | 5 | 91,803 | 01 02 03 04 05 |
| 5 | Glass elevators | exhibitionism | 5 | 91,709 | 01 02 03 04 05 |
| 6 | The watcher across the street | exhibitionism | 5 | 92,879 | 01 02 03 04 05 |
| 7 | Midnight swims | exhibitionism | 5 | 103,286 | 01 02 03 04 05 |
| 8 | Modelling for an artist | exhibitionism | 5 | 96,248 | 01 02 03 04 05 |
| 9 | Private photo shoots | exhibitionism | 5 | 104,734 | 01 02 03 04 05 |
| 10 | Burlesque nights | exhibitionism | 5 | 105,785 | 01 02 03 04 05 |
| 11 | Masked balls | exhibitionism | 5 | 103,572 | 01 02 03 04 05 |
| 12 | A secret online persona | exhibitionism | 5 | 101,955 | 01 02 03 04 05 |
| 13 | A private show for one | exhibitionism | 5 | 107,780 | 01 02 03 04 05 |
| 14 | Anonymous dares by text | dares | 5 | 96,730 | 01 02 03 04 05 |
| 15 | Secret dare clubs | dares | 5 | 93,440 | 01 02 03 04 05 |
| 16 | Truth or dare | dares | 5 | 89,539 | 01 02 03 04 05 |
| 17 | A stranger's challenge at a bar | dares | 5 | 91,160 | 01 02 03 04 05 |
| 18 | Dares between rivals | dares | 5 | 94,055 | 01 02 03 04 05 |
| 19 | Lost bets | dares | 5 | 97,444 | 01 02 03 04 05 |
| 20 | Casino forfeits | dares | 5 | 103,313 | 01 02 03 04 05 |
| 21 | Dares against the clock | dares | 5 | 97,796 | 01 02 03 04 05 |
| 22 | Party dares | dares | 5 | 103,417 | 01 02 03 04 05 |
| 23 | Swapped identities | dares | 5 | 105,888 | 01 02 03 04 05 |
| 24 | Sneaking in where she shouldn't be | dares | 5 | 106,117 | 01 02 03 04 05 |
| 25 | Couples' dares | dares | 5 | 105,283 | 01 02 03 04 05 |
| 26 | Double or nothing | dares | 5 | 110,142 | 01 02 03 04 05 |
| 27 | "I know what you did" | blackmail | 5 | 98,086 | 01 02 03 04 05 |
| 28 | Someone saw her | blackmail | 5 | 95,613 | 01 02 03 04 05 |
| 29 | The lost phone | blackmail | 5 | 96,972 | 01 02 03 04 05 |
| 30 | Her secret persona discovered | blackmail | 5 | 101,771 | 01 02 03 04 05 |
| 31 | A blackmailer she trusts | blackmail | 5 | 102,245 | 01 02 03 04 05 |
| 32 | A blackmailer she wants | blackmail | 5 | 102,745 | 01 02 03 04 05 |
| 33 | A rival with a secret | blackmail | 5 | 109,231 | 01 02 03 04 05 |
| 34 | The perfect bluff | blackmail | 5 | 104,992 | 01 02 03 04 05 |
| 35 | Turning the tables | blackmail | 5 | 111,936 | 01 02 03 04 05 |
| 36 | Two blackmailers | blackmail | 5 | 112,928 | 01 02 03 04 05 |
| 37 | Blackmailing the blackmailer | blackmail | 5 | 110,982 | 01 02 03 04 05 |
| 38 | Setting a trap | blackmail | 5 | 111,745 | 01 02 03 04 05 |
| 39 | The secret deal | blackmail | 5 | 121,328 | 01 02 03 04 05 |
| 40 | The unmasking | blackmail | 5 | 116,724 | 01 02 03 04 05 |
