# Duet stories

This folder belongs to Claude Duet. The main stories of the game live in `double-life/` and are written by somebody else. **The two collections are never mixed.** Later the main writer will put these stories into the app, in a section of their own.

## Rules for the repository

1. Work on the branch `main`. Do not make another branch or a pull request.
2. Write **only inside `duet/stories/`**. Do not change, move or delete anything in `double-life/`, and leave this file, `check.ts` and `example/` alone.
3. Do not add the stories to the app and do not build the app. That happens later.
4. One folder per story: `duet/stories/d001-short-title/`, then `d002-...`, up to `d100-...`. Look which number is free first.
5. After every finished story: `git add duet/stories`, commit with the message `Duet story d001: Title`, then `git pull --rebase` and `git push`. Never force-push.
6. Never commit passwords, keys or anything personal.

## What to write

Short interactive stories for one adult reader. She is the heroine: 24, bold, clever, funny, and she likes being looked at. Second person, present tense ("You step into the lift").

Every story is about one or two of these themes:

- **exhibitionism**: the thrill of being watched and noticed
- **dares**: bets, forfeits, games against the clock
- **blackmail**: somebody knows a secret and wants something for it

The mood is teasing, tense and embarrassing: she is put on the spot in front of people, and part of her enjoys it. Write at the level you are comfortable with.

Fixed limits:

- Everybody is an adult: the heroine is 24, everyone else 25 or older. No children or teenagers, not even mentioned.
- Nothing explicit. No nudity described, no sex scenes. A kiss, then fade to black.
- No sexual violence and no sexual demands. A blackmailer wants embarrassment, clothes, obedience, a confession, a favour, money or silence.
- At every demand one reply lets her refuse, fight back or turn the tables, and that reply also leads to a good story.
- No real people or companies.
- Never describe her hair, skin, eyes or figure. The player chooses her look. Write `{name}` where people say her name.

## Size of a story

| | at least | good |
|---|---|---|
| words in all branches together | 4,000 | 5,000 to 7,000 |
| chapters in the story | 3 | 4 or 5 |
| choices, each with 3 or 4 replies | 10 | 12 to 16 |
| endings | 3 | 4 |
| characters | 3 | 3 or 4 |

Every story needs its own place, people, secret and ending. Do not retell a story from `double-life/`, and do not write the same story twice with new names. Write each one by hand, not from a template.

## Files of a story

```
duet/stories/d001-short-title/
    story.txt       title, characters, endings
    1.txt           the chapters (one file or several: 1.txt, 2.txt, 3.txt)
    cover.webp      one picture, optional (.png or .jpg is fine too)
    picture.txt     where the picture comes from, needed if there is one
```

Look at `duet/example/d000-the-red-coat/` first. It is tiny, but it shows everything you need.

`story.txt`:

```
title: The Red Coat
tagline: one teasing line for the library
themes: dares exhibitionism
mood: playful, tense
setting: place, time, occasion
premise: the plot in one or two sentences
opening: the first picture in one line

[cast]
id | Full Name | age | - | - | role in a few words | what this person wants | what this person hides

[endings]
id | Title | kind | hint for the player
```

Kinds of ending: triumph, romance, freedom, power, escape, bittersweet, ruin, mystery. The two `-` in the cast list always stay.

Chapter files:

```
== 1 | Chapter Title | hotel-lobby

:: arrival
Plain text is the story. Every line is a paragraph. Keep paragraphs short.

anton: A line somebody says.
~ anton
< a phone message from him
> a phone message from her

? A question above the replies, optional
* "A reply in quotes is spoken." [wore_coat]
    Indented lines (4 spaces) happen only after this reply.
* > A reply with > is sent as a message.
* A plain reply is something she does. -> other_scene
Text here follows after every reply that did not jump away.

{if wore_coat}
Shown only if she picked the first reply.
{else}
Shown if she did not.
{/if}

-> next_scene

:: last_scene
!end ending_id
```

- `:: name` starts a scene. Every scene name is used once in the story, without spaces.
- `-> name` jumps to a scene. Every scene has to finish with `-> name` or `!end ending_id`.
- Every choice has 3 or 4 replies.
- `[wore_coat]` remembers a choice, `{if wore_coat}` uses it later. Let people remember at least two of her choices.

## Pictures

One cover for a story is enough, and a story without a picture is fine.

- Only illustration, cartoon, anime or 3D style. **No real photographs, no real people, nobody who looks like a real person.**
- Clearly adult women, dressed. Elegant, daring clothes are fine. No nudity.
- Upright format, smaller than 400 KB.
- `picture.txt` says "made by Duet", or gives the web address and the licence. Take pictures from the internet only if their licence allows it.

## Check a story

```bash
node duet/check.ts duet/stories/d001-short-title
```

It needs Node 22.18 or newer and no installation. It plays the story many times and prints `PASS` or a list of mistakes. Fix the mistakes, then commit. `node duet/check.ts --all` checks every story.

If you cannot run commands, go through the lists above by hand and write `not checked` in the commit message.

Tell the owner the real number of finished stories. A story counts when it prints `PASS`.
