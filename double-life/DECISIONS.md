# Decisions

Taken without asking, because nobody was awake to ask.

1. **Folder**: everything lives in `double-life/`.
2. **Branch**: all work goes to `claude/youthful-tesla-cse53y`. This environment allows pushes only to that branch. The repository was empty, so it is the only branch.
3. **App name on the phone**: "Folio", with a plain page icon. "Double Life" appears only inside the app.
4. **Story format**: own plain-text script (see `docs/WRITING_GUIDE.md`), compiled to compact JSON and compressed, one pack per story.
5. **"At least 10,000 words across its branches"** is counted on player-visible text only. Header notes, plans and Secret Mode messages do not count.
6. **"3,000 words in a single playthrough"** is checked on the shortest possible path, not on the average.
7. **The heroine's looks** are never described in the text, so the player can fill them in.
8. **Different lives**: stories place her in different situations. Secret Mode explains this: an unknown hand, the Bookkeeper, sends her from one life into the next.
9. **Blackmail** never involves sexual demands. Intimacy is always one reply among several and fades to black.
10. **Pictures**: replaced by decision 12.
11. **Writing**: stories are written one after another in one hand, with planned premises and automatic checks.
12. **Pictures** (new instructions by the player, 24 December). All drawn people, places, covers and the whole drawing pipeline are deleted, and no picture is ever made here again. The story has the whole screen, with larger type and more contrast. Pictures may only be existing 3D, cartoon or anime illustrations from the internet: no photographs of real people. Only pictures that are free to reuse and show clearly adult women in party wear or swimwear are taken, few of them, with source and licence noted. 24 drawings come from Openclipart, see `docs/PICTURES.md`. They appear on covers, the home screen, chapter openings and endings, never behind the text.
13. **Much higher intensity** (new instruction by the player, 24 December). Round 1 was too mild. From round 2 on exhibitionism, dares and blackmail have to expose and humiliate her in public, with consequences, and the reply that refuses or turns the tables is always there. Rules in chapters 4 and 5 of `docs/WRITING_GUIDE.md`, enforced per chapter by the validator. The 40 stories of round 1 are to be sharpened afterwards.
14. **The hard limits stay**: fade to black, adults only, nobody is ever forced into sex, touch or nudity.
15. **Harder still, and more choice** (the player's second wish of 24 December). From Palermo (c11r02) on: more exposure, more humiliation, blackmail with real samples, public tasks and deadlines, and four replies at most choice points (at least 60 of 100). Checked by the validator. Decision 14 stays as it is.
16. **Two collections** (the player, 26 December). Claude Duet writes about 100 simpler stories in `duet/` at the top of the repository (rules: `duet/README.md`, check: `node duet/check.ts --all`). They never enter `content/stories`, the index, the campaign or the count of main stories. When the player gives the word, the ones that pass go into the app as a section of their own, working name "Side Stories". Duet may make its own drawn pictures. Decision 12 still holds for the main stories. Until that word no new main story is written. Target for now: 1,000.
17. **A third collection** (the player, 26 December). Gemini (Antigravity) writes stories in `gemini/`, as many as it can, harder than before (`gemini/INTENSITY.md`), and the player does not trust it with anything else. It pushes only to the branch `gemini-stories`, which is never merged and from which nothing is ever run. `bash tools/take-gemini.sh` shows what it changed and takes only the story files, which are then checked with our own `node tools/gemini-check.ts --all`. In the app Gemini's stories get a section of their own, working name "Wild Cards", apart from the main stories and from Duet's "Side Stories". Read a sample of them and look at every picture before they go in.
