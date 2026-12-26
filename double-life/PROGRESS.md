# Progress

Written by `tools/finish.sh` after every story. A new session can resume from here.

- Finished stories: **117** (goal 1,000, then 2,000)
- Words in finished stories: **2,090,139** (counted by `tools/validate.ts`, player-visible text only)
- Shortest story: 12,098 words. Longest: 27,028 words.

## Newest instructions of the player (24 December)

- The first round was far too mild. From round 2 on every chapter puts her on display and it costs her something: rules in chapters 4 and 5 of the guide, checked by the validator. Hard limits unchanged. Round 1 gets sharpened later.
- All drawn art is deleted, none is ever made again. Only existing 3D, cartoon or anime pictures from the internet may be used, never photographs (`DECISIONS.md`, 12). Stories come first.

## Stopped here on 25 December 2026, at the owner's request

- **Paused. Do not write a new story until the owner says so.** The target is 1,000 stories for now.
- Meanwhile Claude Duet writes about 100 simpler stories in `duet/` at the top of the repository, by the rules in `duet/README.md`. They are counted apart and never moved into `content/stories`, the index or the campaign.
- When the owner gives the word: go on with the main stories below, and put the Duet stories that print PASS (`node duet/check.ts --all`) into the app as a section of their own, named "Side Stories" unless the owner picks another name. Check their pictures by eye first (no photographs).
- Gemini writes as many as it can in `gemini/`, on the branch `gemini-stories` only. Never merge that branch: use `bash tools/take-gemini.sh` (`DECISIONS.md`, 17). On 26 December its first 35 stories (g001 to g035) were refused: one skeleton and one plot. g036 to g038 were read and are good. See `gemini/FEEDBACK.md`.
- **For our own stories too:** 39 of the 117 share one outline (three shared chapters, three routes, three to four exits each). From the next story on, build them differently.
- A fresh run of `node tools/validate.ts --all`: 117 stories pass, 2,090,121 words.
- `content/drafts/c26/r03-double-room-double-rate` is an unfinished draft and is not counted. It fails two checks: too little blackmail (0.9 theme words per 100, needs 1.0) and the chapter "Folio four: fixed assets" is too mild (16 per 1,000, needs 17). Fix those, move the folder to `content/stories/c26/`, then run `tools/finish.sh`.
- After that: c39 and c40 in round 3 (premises in `content/seeds/r03.md`), then release 0.8.0, code 54, at 120 stories.
- `release/Folio.apk` is version 0.7.0 with the first 100 stories. Stories 101 to 117 are not in it.
- Everything is on GitHub since 25 December 2026, on `main` and on `claude/youthful-tesla-cse53y`. Earlier pushes were refused (HTTP 403) until the Claude GitHub App was installed on the account that owns the repository.

## How to resume

1. Read `docs/WRITING_GUIDE.md`. Premises that are not written yet are in `content/seeds/`.
2. The next story is the lowest round that is missing in the table below.
3. Write it, then run `bash tools/finish.sh content/stories/cNN/rNN-slug`. It validates, compares, indexes, commits and pushes.
4. After every 20 stories run `npm run apk` and commit `release/`.

## Stories per category

| # | Category | Theme | Stories | Words | Rounds done |
|---|---|---|---|---|---|
| 1 | Open curtains | exhibitionism | 3 | 54,727 | 01 02 03 |
| 2 | Hotel balconies | exhibitionism | 3 | 46,515 | 01 02 03 |
| 3 | Rooftop nights | exhibitionism | 3 | 46,537 | 01 02 03 |
| 4 | Daring dresses | exhibitionism | 3 | 48,920 | 01 02 03 |
| 5 | Glass elevators | exhibitionism | 3 | 48,911 | 01 02 03 |
| 6 | The watcher across the street | exhibitionism | 3 | 49,993 | 01 02 03 |
| 7 | Midnight swims | exhibitionism | 3 | 58,674 | 01 02 03 |
| 8 | Modelling for an artist | exhibitionism | 3 | 52,483 | 01 02 03 |
| 9 | Private photo shoots | exhibitionism | 3 | 59,208 | 01 02 03 |
| 10 | Burlesque nights | exhibitionism | 3 | 61,739 | 01 02 03 |
| 11 | Masked balls | exhibitionism | 3 | 59,572 | 01 02 03 |
| 12 | A secret online persona | exhibitionism | 3 | 58,039 | 01 02 03 |
| 13 | A private show for one | exhibitionism | 3 | 64,756 | 01 02 03 |
| 14 | Anonymous dares by text | dares | 3 | 53,836 | 01 02 03 |
| 15 | Secret dare clubs | dares | 3 | 48,403 | 01 02 03 |
| 16 | Truth or dare | dares | 3 | 45,697 | 01 02 03 |
| 17 | A stranger's challenge at a bar | dares | 3 | 46,190 | 01 02 03 |
| 18 | Dares between rivals | dares | 3 | 48,959 | 01 02 03 |
| 19 | Lost bets | dares | 3 | 50,132 | 01 02 03 |
| 20 | Casino forfeits | dares | 3 | 56,743 | 01 02 03 |
| 21 | Dares against the clock | dares | 3 | 50,607 | 01 02 03 |
| 22 | Party dares | dares | 3 | 57,759 | 01 02 03 |
| 23 | Swapped identities | dares | 3 | 59,755 | 01 02 03 |
| 24 | Sneaking in where she shouldn't be | dares | 3 | 58,951 | 01 02 03 |
| 25 | Couples' dares | dares | 3 | 58,715 | 01 02 03 |
| 26 | Double or nothing | dares | 2 | 36,385 | 01 02 |
| 27 | "I know what you did" | blackmail | 3 | 49,484 | 01 02 03 |
| 28 | Someone saw her | blackmail | 3 | 46,403 | 01 02 03 |
| 29 | The lost phone | blackmail | 3 | 47,538 | 01 02 03 |
| 30 | Her secret persona discovered | blackmail | 3 | 49,971 | 01 02 03 |
| 31 | A blackmailer she trusts | blackmail | 3 | 48,636 | 01 02 03 |
| 32 | A blackmailer she wants | blackmail | 3 | 49,501 | 01 02 03 |
| 33 | A rival with a secret | blackmail | 3 | 59,151 | 01 02 03 |
| 34 | The perfect bluff | blackmail | 3 | 52,888 | 01 02 03 |
| 35 | Turning the tables | blackmail | 3 | 58,565 | 01 02 03 |
| 36 | Two blackmailers | blackmail | 3 | 59,828 | 01 02 03 |
| 37 | Blackmailing the blackmailer | blackmail | 3 | 57,762 | 01 02 03 |
| 38 | Setting a trap | blackmail | 3 | 57,283 | 01 02 03 |
| 39 | The secret deal | blackmail | 2 | 37,860 | 01 02 |
| 40 | The unmasking | blackmail | 2 | 33,063 | 01 02 |
