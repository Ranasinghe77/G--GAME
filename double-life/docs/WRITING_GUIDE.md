# Writing guide

You are writing long interactive novellas for **Double Life**, an offline game for one adult woman. Three themes only: **exhibitionism** (the thrill of being noticed), **risky dares**, **blackmail**. Each story must be a real story that a grown-up would stay up late for: a hook, people with secrets, a plot that turns, and choices that matter.

## 1. The job, step by step

1. Read your seed (premise, shape, voice, twist idea). Read the entries of the same category in `content/INDEX.md` if there are any. Yours must differ in setting, situation, characters, twist and endings. You may improve the seed. You may not flatten it.
2. Plan in your head: who wants what, who lies, what the player can find out and when, the 3 routes, the 2 twists and where their clues are planted, the endings.
3. Create `content/stories/cNN/rNN-short-slug/` and write `story.txt`, then the chapter files one at a time, then `echo.txt`. Save each file as soon as it is written.
4. Run `node tools/validate.ts content/stories/cNN/rNN-short-slug`. It counts words, checks the format and the rules, and sends bots down every route. Fix every ERROR. If a story is too short, add scenes, consequences or a new branch. Never pad.
5. Reread the paths as a player would. Fix contradictions, wrong names, clues that lead nowhere, and people who know things they were never told **on that path**.
6. Run `bash tools/finish.sh content/stories/cNN/rNN-short-slug`. It validates again, compares the story with the whole library, updates the index and PROGRESS.md, commits and pushes. If it says TOO ALIKE, change the plot or the wording. Then start the next story.

Never edit other people's story folders, the engine, the tools or the index by hand. Never run git yourself.

## 2. What a story needs (the validator enforces it)

| | minimum | aim for |
|---|---|---|
| words across all branches | 10,000 | 11,500 to 14,000 (a seed marked MAJOR: 20,000 to 26,000) |
| shortest possible playthrough | 3,000 words | 3,300+ |
| chapters in one playthrough | 5, at most 10 | 6 or 7 |
| choice points, each with 3 or 4 replies | 25, and 9 per playthrough | 32 to 45 |
| major routes with their own events | 3, each 1,500+ own words and 4+ own choices | 2,800 to 3,500 words each |
| endings | 6, at least one hidden | 7 or 8 |
| characters with a motive and a secret | 4 | 4 to 6 |
| real twists with 2+ planted clue scenes | 2 | 2 or 3 |
| clues for the clue board | 4 | 5 to 7 |
| chat messages / spoken lines | 25 / 40 | more |
| flags set in one chapter and used in a later one | 4 | 8+ |
| replay variations `{~a\|b}` | 5 | 8+ |

A shape that works: chapters 1 and 2 shared (3,600 to 4,200 words together), then a choice that splits into three routes of 3 to 5 chapters each. Routes must contain different **events**, allies, places and truths, not the same scene reworded. Other shapes are welcome if the numbers hold: routes that split in chapter 1, routes that cross, a shared finale with different power positions.

Every chapter ends on a cliffhanger, a reveal or a dangerous choice.

## 3. Voice and style

- Second person, present tense. "You". The first line starts in the middle of the tension. No weather reports, no waking up, no "it was a night like any other".
- **The answer to a reply is present tense, too** ("He looks up", not "He'd looked up"). "There'd been", "he'd got", "you'd not known" are banned as a habit. No stretched shouting (NOOOOO), one or two words in capitals are loud enough. Not every scene needs the same four replies (strip, shout, detective, refuse): mix kinds, lengths and tones. Write people as they really speak English: "she has", "he's holding", "nobody moves", not "one's got to".
- She is 24, bold, clever, playful, and funny. She likes being looked at and knows it. She is never stupid, never helpless, never a victim for long. Use `{name}` where people would really say a name, about 8 to 25 times in the file set.
- **Never describe her hair, skin, eyes or figure** (the player picks her look). Never give her a fixed profession, home town, parents or a past that other stories would contradict. A reason for being here tonight is enough. In a couples story the partner belongs to that story only.
- Write for a phone: paragraphs of 1 to 4 sentences, most under 50 words, none over 90. Chat messages short, like real ones.
- **Every story has its own voice.** The example story is dry and full of comparisons. Yours must not copy that. Follow the voice in the seed: breathless, deadpan, fairy-tale, sports commentary, confession, noir, farce, letters, whatever it says, and keep it up to the end.
- Characters sound different from each other. Every man texts in his own way (length, punctuation, jokes, spelling, timing). A reader should know who is talking with the names covered.
- Heat comes from eyes, whispers, closeness, clothes, being watched, waiting, nearly getting caught, not knowing whom to trust. Let desire be specific: a hand held an inch away beats a paragraph of adjectives.
- Dialogue carries scenes. People interrupt, dodge, joke, lie. Nobody explains their feelings in full sentences like a therapist.
- Consequences: a choice changes what happens next, and somebody brings it up later. Use flags for that.
- Concrete, odd, local details. Names, food, sounds and streets that belong to the place in the seed. Names that fit the culture and are not the usual ones. Avoid Elena, Marcus, Julian, Adrian, Lucas, Luca, Vivienne, Victor, Sebastian, Damien, Dominic, Isabelle, Sofia, Kai, Elias, Theo, Lena, Mara, Marco, Clara, Nadia, Rafael, Leo, Max, Alex, Sable, Vance, Blackwood, Sinclair, Thorne, Moreau, Laurent, Voss, Chen, Kade, Cole, Ash.

Habits to avoid (some are errors in the validator):
- dashes as punctuation. Use a full stop or a comma. At most a few — per chapter.
- "not X but Y", "It isn't X. It's Y.", three-part lists by reflex, one-line paragraphs that only announce drama ("And then everything changed."), closing every scene with an aphorism.
- hearts that hammer, breath you didn't know you were holding, shivers down spines, electricity, smirks everywhere, silence that stretches, eyes that darken, "something shifts", "dangerous" as a compliment.
- the same comparison machine in every line. Two good comparisons per page are plenty.
- repeating a sentence on several branches. Rewrite it each time.

## 4. Intensity (since round 2, decided by the player: the first round was far too mild)

This is what she comes for: being exposed, watched, judged, talked about as if she were a thing, and having to stand there. Charm and wit are seasoning. Pressure is the meal.

**Every chapter needs at least one scene in which she is truly on display and it costs her something.** Not "somebody might look". They look, they comment, they compare, they laugh, they wait for her to break.

Tools, use several per story:
- **The exposed body, never explicit**: a hem pinned too high, a dress that is wet, borrowed, too small, held by one hook, slipping by centimetres while both her hands are taken. Bright light. No coat. No way to turn her back on everybody. She may end up with nothing on in front of everybody (decision 19). The reader feels skin, air and eyes; the text never describes her body graphically.
- **The verdict**: strangers discuss her in front of her. Price, points out of ten, bets on how long she lasts. Somebody speaks about her to somebody else as if she could not hear.
- **The order in public**: kneel and tie my shoe, read it aloud, ask him properly, say thank you, stay on the table. Small, exact, seen by everyone.
- **The known secret**: he knows, she knows that he knows, and he makes her smile through dinner. Her own words, diary, recording or photograph used in front of people who matter.
- **The double shame**: part of her likes it. Say so. Her face is hot and she has not left. Somebody notices, and says it aloud.
- **The ladder**: each step a little worse than the last and only just worse, so that refusing now would mean having done the last one for nothing.
- **The aftermath**: people remember. The next day the waiter smiles. The lift goes quiet.

**The way out is always real.** At every humiliating demand one visible reply refuses, fights back or turns it on him, and that reply leads to a story that is just as strong. Turning the tables should hurt *them* in the same coin: public, exact, deserved. She is humiliated, she is never broken, and she chooses what she wants.

The validator counts words of exposure and pressure in every chapter from round 2 on. The count is a floor, not the goal.

**Harder still, and more to choose from (the player's wish, 24 December, second message).** Stories written after that date need 17 pressure words per 1,000 in every chapter, and at least 60 of 100 choice points must offer four replies instead of three. Blackmail has teeth: a named deadline, a price that is public and humiliating, a sample that is really shown or played, and a next step that is worse. The fourth reply is a different *event*, best the most shameless or the most vengeful one, never a rewording. One visible reply always refuses.

## 4a. Ten times harder (the owner, 27 December)

The pressure words are a floor (20 per 1,000 in every chapter). What makes it ten times harder is **stakes, not adjectives**:

- **It gets out.** In every story the secret really comes out once, before the very person who must never know, and she has to go on standing there. No rescue in the same scene.
- **It costs.** She loses something she wanted: a job, a friend, a name, a man, the last word. The story remembers it.
- **The blackmailer is good at it.** He knows her habits, he's a step ahead, he's often right about her. Every payment buys the next demand, and the demand is made to measure for *her* shame, not for anybody's.
- **She is made to do it herself.** Read it out, ask for it, choose which of two humiliations, count the seconds, thank them. What she says with her own mouth burns longest.
- **Scale.** At least one set piece per route that nobody forgets: a stadium, a stranded train, a city that has read her diary, a wedding, a whole island. And at least one scene with only two people that is worse.
- **Time.** Shame that lasts: a scene in real time, a week in which everybody knows, a nickname that sticks.
- **She likes it, and somebody proves it.**
- **The payback is as big as the crime.** Exact, public, in the same coin.
- **Every story is built differently.** Two routes or five, long and short ones, a route that crosses into another, a story told backwards, one room, one night, one year. The outline is chosen for the plot.

Chapter 5 stays as it is.

## 5. Hard limits

- **Never explicit.** Kisses, closeness, undone buttons, then fade to black. No sex scenes, no explicit words. She may be naked; it's told through air, faces, hands, and what she's got left to hide behind, never graphically.
- **Everybody is 25 or older** except her (24). Adult places only. No children or teenagers, not even mentioned.
- Intimacy happens only if the player chooses that reply, and there is always another reply. Nobody is too drunk to choose. Nobody is pressured into sex or into being touched, ever.
- Blackmail demands are about humiliation in public, clothes, obedience, confession, service, money, silence, betrayal. They may demand that she strips, in public too (decision 19): she does it herself, or refuses. **Never sexual acts, never stripping by force, never sexual violence.**
- Refusing, fighting back and turning the tables always lead to good story, never to a dull stop.
- No real people, real companies or real crimes. No slurs. No drugs as fun. No suicide.
- Every chapter is about being seen, a dare or a secret held over somebody.

## 6. The format

`story.txt`:

```
title: ...
tagline: one line for the library, teasing, no spoiler
themes: exhibitionism blackmail        (the theme of the category first; add a second only if it is really there)
mood: seductive, playful
setting: place, time, occasion
premise: 1 to 3 sentences, for the index only, may spoil
opening: one line describing the first image, for the index only
meters: thrill 20, exposure 10, reputation 60, leverage 10
vary: culprit = anton, mirela          (optional: changes from replay to replay, test with {if culprit=anton})

[cast]
id | Full Name | age | art id or - | outfit | role in a few words | motive | secret

[routes]
id | Title | one line, shown to the player after she has found it

[clues]
id | Title | text shown on the clue board

[twists]
node_label | what is revealed | planted: earlier_node, other_earlier_node

[endings]
id | Title | kind | hint shown in the library while it is not found yet
*id | Title | kind | hint            (* = hidden, hard to find)
```

Kinds: triumph, romance, freedom, power, escape, bittersweet, ruin, mystery. An anonymous number is a cast entry with art `-` and outfit `-` (it still needs an age, use 30). Characters have no portraits: art is always `-`, outfit is always `-`. Backgrounds and expressions in old stories are ignored; a chapter header may name any place.

Chapter files `1.txt`, `2.txt`, `3a.txt`, `3b.txt`, `3c.txt` (one file may hold several chapters):

```
== 1 | Chapter Title | background | who is on screen      e.g.  == 3 | The Bet | casino | anton smirk, mirela cold

:: label                    a scene. Labels are unique in the whole story
:: label @route             a scene that belongs to a route (needed for the route word count)

Plain text is narration. Every line is its own paragraph.

anton (smirk): You're late.          spoken line, expression optional
me: And you're early.                her own spoken line (seldom needed, replies do this)

~ anton                              opens the chat with anton
< where are you                      message from him
< mirela: message in a group chat from somebody else
> on my way                          message from her
!buzz                                phone vibrates

? Optional question above the replies
* "A reply in quotes is spoken." [thrill+5, flag_name]
    Indented lines happen only after this reply. 4 spaces.
    anton (cold): Is that so.
* > A reply starting with > is sent as a chat message. [leverage+3, trust+1]
* A plain reply is something she does. {if flag_name} -> other_label
* Every choice has 3 or 4 replies. [plan=run] -> label
Text here, not indented, follows after every reply that did not jump away.

{if flag_name and trust>=2}
A block that is shown only under a condition.
{elif plan=run or not met_anton}
...
{else}
...
{/if}

{flag_name ? shown if true | shown if not} inside a line. {~one|two|three} changes with every replay.

-> label                    jump
!end ending_id              the story ends here
```

- Chat lines with variants: put the sign first, `< {flag ? a | b}`, never `{flag ? < a | < b}`. Same for spoken lines.
- A timed choice: `?8 The lift doors are closing.` gives 8 seconds, then the **last** reply happens by itself. Great for dares against the clock. Use it a few times where it fits.
- `[...]` after a reply: meters `thrill exposure reputation leverage` with +n or -n (3 to 12), numbers of your own (`trust+1`), flags (`saw_key`), words (`plan=roof`). Meters run from 0 to 100. Test them where it matters: `{if exposure>=60}`.
- Every path of a scene ends with `-> label` or `!end id`. A reply without `->` falls through to the text below the choice.
- At least 3 replies must be visible at any time, so give a choice with one `{if}` reply three others.
- Commands: `!bg place`, `!show anton calm, mirela cold` (`!show me soft` puts the heroine herself on stage), `!hide`, `!clue id`, `!missed anton`, `!call anton` ... `!hangup`, `!buzz`, `!heart`, `!heart off`, `!pause 2`, `!set flag, n+1`, `!sound name`.
- Sounds: ring door glass camera rain steps lock lift crowd thunder engine splash applause click knock paper train chip.
- Expressions: calm smile smirk cold angry worried shocked soft sad intense. They are not shown, leave them out.
- `{name}` is the player's name. `*word*` is italic. `run` is the number of this playthrough: `{if run>=2}` may show something only a returning player gets.

`echo.txt` holds the Secret Mode material. In Secret Mode an unknown hand throws her from one life into the next, and people from old stories write to her again.

```
:: hook
80 to 180 words: how this story reaches her (an envelope, a key, a name, a dare from an unknown sender). Tense, specific, ends at the door of chapter 1. With one choice of 3 replies.

:: echo_anton {if end=ending_a or end=ending_b}
~ anton
< a message weeks later that remembers what she did
* > reply [meter]
    < his answer
* > reply
    < ...
* Leave him on read.
    ...
```

At least 4 echoes from different characters, 50 to 120 words each. Together they must cover every ending (leave out the `{if}` for one that always fits). They may test any flag of the story. An echo is a small scene of its own: a new threat, a temptation, a debt called in, a joke only the two of them get.

## 7. Quality check before you finish

- Would the first 100 words make her miss her stop?
- Could any chapter be moved into another story unchanged? Then it is filler. Rewrite it.
- Does each route answer a different question?
- Are both twists fair (the clue was there) and still a surprise?
- Does somebody remember at least four of her choices, out loud?
- Is the hidden ending worth the hunt?
- Is it fun?

The format example is `content/stories/c01/r01-dont-stop-now/`: read `story.txt`, `1.txt` and `echo.txt`.

## 7. Catalogue

### People

- `m01` looks about 34, olive skin, black slicked-back hair, stubble, athletic
- `m02` looks about 41, fair skin, salt-and-pepper side-parted hair, tall
- `m03` looks about 29, ebony skin, black close-cropped hair, athletic
- `m04` looks about 37, tan skin, espresso wavy hair, short beard, broad
- `m05` looks about 31, porcelain skin, copper tousled hair, slim, freckles
- `m06` looks about 52, peach skin, silver swept-back hair, tall
- `m07` looks about 33, brown skin, black wavy hair, stubble, slim
- `m08` looks about 45, deep skin, shaved head, goatee, broad
- `m09` looks about 28, peach skin, blond styled quiff hair, athletic
- `m10` looks about 39, fair skin, brown buzz-cut hair, stubble, broad, scar
- `m11` looks about 30, peach skin, black curtain-parted hair, slim
- `m12` looks about 47, olive skin, salt-and-pepper swept-back hair, short beard, athletic
- `m13` looks about 35, ebony skin, black shoulder-length locs hair, short beard, tall
- `m14` looks about 26, olive skin, espresso curly hair, slim
- `m15` looks about 58, fair skin, white thinning hair, full beard, soft, glasses
- `m16` looks about 32, tan skin, brown tied-up hair, full beard, athletic
- `m17` looks about 36, porcelain skin, black slicked-back hair, tall
- `m18` looks about 43, brown skin, black side-parted hair, moustache, soft, glasses
- `m19` looks about 27, deep skin, black short twists hair, slim, earring
- `m20` looks about 49, tan skin, salt-and-pepper thinning hair, stubble, broad
- `m21` looks about 30, fair skin, honey wavy hair, stubble, athletic
- `m22` looks about 38, peach skin, espresso slicked-back hair, slim, glasses
- `m23` looks about 55, deep skin, silver close-cropped hair, short beard, tall
- `m24` looks about 29, olive skin, black undercut hair, athletic, tattoo
- `m25` looks about 42, fair skin, auburn tousled hair, short beard, broad
- `m26` looks about 33, brown skin, black styled quiff hair, short beard, athletic
- `m27` looks about 61, olive skin, white swept-back hair, moustache, tall
- `m28` looks about 35, peach skin, platinum long loose hair, slim
- `m29` looks about 40, tan skin, black buzz-cut hair, goatee, athletic, tattoo
- `m30` looks about 26, fair skin, brown curly hair, soft, glasses
- `m31` looks about 44, porcelain skin, copper side-parted hair, moustache, tall
- `m32` looks about 31, ebony skin, shaved head, full beard, broad, earring
- `m33` looks about 36, olive skin, espresso long loose hair, stubble, athletic
- `m34` looks about 50, peach skin, salt-and-pepper swept-back hair, slim
- `m35` looks about 28, brown skin, black curly hair, athletic
- `m36` looks about 46, tan skin, salt-and-pepper swept-back hair, stubble, broad, eyepatch, scar
- `w01` looks about 32, porcelain skin, black sleek bob hair, slim
- `w02` looks about 29, deep skin, black full afro hair, curvy
- `w03` looks about 45, fair skin, silver low chignon hair, tall
- `w04` looks about 27, olive skin, espresso long wavy hair, curvy
- `w05` looks about 35, peach skin, black long straight hair, petite
- `w06` looks about 38, fair skin, copper long wavy hair, tall, freckles
- `w07` looks about 30, brown skin, black long side braid hair, slim
- `w08` looks about 52, tan skin, salt-and-pepper pixie cut hair, athletic
- `w09` looks about 26, peach skin, blond high ponytail hair, athletic
- `w10` looks about 33, ebony skin, black close-shaved hair, tall, earring
- `w11` looks about 41, olive skin, chestnut shoulder-length with a fringe hair, slim
- `w12` looks about 28, fair skin, platinum 1920s finger waves hair, curvy, beauty mark
- `w13` looks about 36, deep skin, black box braids hair, athletic
- `w14` looks about 58, porcelain skin, white sleek bob hair, slim, glasses
- `w15` looks about 31, tan skin, auburn curly hair, curvy
- `w16` looks about 34, peach skin, espresso tied-up hair, petite, glasses
- `w17` looks about 27, brown skin, black long wavy hair, curvy, beauty mark
- `w18` looks about 40, ebony skin, silk headwrap, tall, earring
- `w19` looks about 30, fair skin, plum pixie cut hair, slim, tattoo
- `w20` looks about 48, olive skin, espresso low chignon hair, curvy
- `w21` looks about 26, porcelain skin, copper long side braid hair, petite, freckles
- `w22` looks about 37, tan skin, chestnut long straight hair, tall
- `w23` looks about 43, deep skin, black tied-up hair, slim
- `w24` looks about 29, peach skin, black shoulder-length with a fringe hair, slim
- `w25` looks about 33, fair skin, honey curly hair, curvy
- `w26` looks about 62, olive skin, silver long wavy hair, tall
- `w27` looks about 28, brown skin, espresso high ponytail hair, athletic, scar
- `w28` looks about 35, porcelain skin, platinum long straight hair, tall
- `w29` looks about 39, tan skin, auburn sleek bob hair, athletic
- `w30` looks about 31, ebony skin, black curly hair, slim

### Backgrounds

`hotel-room` `hotel-corridor` `hotel-lobby` `balcony` `rooftop` `rooftop-bar` `elevator` `lift` `stairwell` `bar` `speakeasy` `club` `casino` `card-room` `ballroom` `masquerade` `stage` `backstage` `dressing-room` `art-studio` `photo-studio` `gallery` `museum` `library` `archive` `office` `boardroom` `penthouse` `apartment` `windows` `courtyard` `street` `alley` `market` `bridge` `harbour` `yacht` `ferry` `beach` `pool` `baths` `lake` `garden` `maze` `greenhouse` `vineyard` `terrace` `mansion` `dining-room` `kitchen` `cellar` `vault` `car` `garage` `train` `station` `airport` `attic` `cabin` `snow` `desert` `opera` `control-room` `radio` `fairground` `racetrack` `atelier` `auction` `cinema` `chapel` `lighthouse` `clocktower` `tower-office` `crossroads` `police` `hospital` `laundry` `pharmacy` `houseboat` `castle`

## Italics

One stressed word now and then, never several in a sentence, none in reply buttons. `tools/story/calm.py <folder>` takes out the rest and is run by `finish.sh`.
