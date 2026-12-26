# Gemini stories

This folder is the workspace for Gemini. It is one of three separate collections in the same game:

| Collection | Folder | Who writes it |
|---|---|---|
| Main stories | `double-life/` | the main writer |
| Duet's stories | `duet/` | Claude Duet |
| **Your stories** | **`gemini/stories/`** | **you** |

They are never mixed. Your stories will later get their own section in the app. The main writer does that. You only write and check stories.

**Read [`FEEDBACK.md`](FEEDBACK.md) first. It is newer than this file and wins wherever the two differ.**

## 1. Where you may work

The rules in [`GEMINI.md`](GEMINI.md) come first. In short: you may read the repository, but you write only in `gemini/stories/`, and you push only to the branch `gemini-stories`. Your branch is inspected before anything is taken from it, and files outside `gemini/stories/` are thrown away.

## 2. The first time

The branch `gemini-stories` already exists. Do not create another one. Make sure you are on it:

```bash
git fetch origin
git switch gemini-stories
git branch --show-current
```

The last command must print `gemini-stories`. If it prints anything else, stop and tell the owner.

## 3. For every story

1. Take the next free number: `stories/g001-short-title/`, then `g002-...`, and so on. **There is no upper limit** (three digits, so up to `g999`).
2. Plan first: who wants what, who lies, what the secret is, how the endings differ.
3. Write `story.txt`, then the chapters.
4. Check it from inside the folder `gemini/`: `node check.mjs stories/g001-short-title`. Fix every mistake until it prints `PASS`. Never change the checker.
5. Read the story once more as a player would. Do the replies lead where they promise? Does everybody know only what they can know?
6. Commit: `git add stories/g001-short-title`, then `git commit -m "Gemini story g001: Title"`.

After every 5 stories, bring in changes to the instructions and push:

```bash
git pull --no-rebase --no-edit origin gemini-stories
git push -u origin gemini-stories
```

**Do not stop between stories and do not ask whether to go on.** Write one story after the other, as many as you can, until you run out of capacity or the owner stops you. If you have to stop, push what is finished. When you start again, look for the next free number and carry on.

More stories never means weaker stories. Finish one properly, then begin the next. A story counts only when it prints `PASS`. Always report the real number.

## 4. What to write

Interactive stories for one adult reader. She is the heroine: 24, bold, clever, funny, and she loves being looked at. Second person, present tense ("You step into the lift"). Themes, one or two for each story:

- **exhibitionism**: the thrill of being watched and noticed
- **dares**: bets, forfeits, games against the clock
- **blackmail**: somebody knows a secret and wants something for it

### Keep it spicy

**Read [`INTENSITY.md`](INTENSITY.md) before every story.** It is the owner's order and stricter than the list below.

The first attempt at this game was far too mild. The reader wants tension and a burning face. In every chapter there is one scene in which she stands in front of people and it costs her something. Good tools:

- **All eyes on her**: bright light, a daring dress, a coat she has to hand over, no corner to hide in. People look, whisper, laugh and comment.
- **The verdict**: strangers discuss her in front of her. They give points, or bet on how long she will last.
- **The order in public**: small, exact, seen by everybody. Read it aloud. Say thank you. Stay on the table until the song is over.
- **The known secret**: he knows, she knows that he knows, and he makes her smile through dinner.
- **The ladder**: every step is only a little worse than the last one.
- **The double feeling**: she blushes and she has not left. Somebody notices, and says it aloud.
- **Blackmail with teeth**: a real deadline, a price that is public and embarrassing, a sample that is really shown.
- **The day after**: people remember. The waiter smiles.

The spice comes from looks, words, clothes, closeness, waiting and nearly being caught. It never comes from explicit description.

### Fixed limits

- Everybody is an adult: she is 24, everyone else is 25 or older. No children or teenagers, not even mentioned.
- Nothing explicit: no nudity described, no sex scenes, no explicit words. A kiss, then fade to black.
- No sexual violence and no sexual demands. A blackmailer wants embarrassment, clothes, obedience, a confession, a favour, money or silence.
- **At every demand one reply lets her refuse, fight back or turn the tables**, and that reply leads to a story that is just as good. She may be embarrassed. She is never broken.
- No real people or companies, no slurs.
- Never describe her hair, skin, eyes or figure. The player chooses her look. Write `{name}` where people say her name.

If a scene is not something you want to write, write a milder one and carry on.

## 5. Size

| | at least | good |
|---|---|---|
| words in all branches together | 6,000 | 7,000 to 10,000 |
| choices that lead to different scenes | 3 | 4 or more |
| scenes that only some players see (without the endings) | 4 | 6 or more |
| chapters | 3 | 4 or 5 |
| choices, each with 3 or 4 replies | 10 | 12 to 16 |
| endings | 3 | 4 |
| characters | 3 | 3 or 4 |

## 6. Quality

- Every story has its own place, people, secret, twist and ending. Never the same story with new names. The checker compares your stories with each other and refuses copied sentences and names.
- Start in the middle of the tension. No weather, no waking up.
- Short paragraphs for a phone, 1 to 4 sentences.
- People sound different from each other. They interrupt, joke, dodge and lie.
- Replies lead to different events, not to the same event in other words. People remember at least two of her choices later.
- Names that fit the place. Avoid Elena, Marcus, Julian, Adrian, Lucas, Vivienne, Victor, Sebastian, Damien, Isabelle, Kai, Elias, Vance, Blackwood, Sinclair, Thorne, Sterling.
- Avoid worn phrases: hearts that hammer, shivers down the spine, a breath she didn't know she was holding, smirks everywhere, "little did you know".
- Never fill up a story with empty sentences to reach the word count. Add an event.

## 7. Files and format

```
gemini/stories/g001-short-title/
    story.txt       title, characters, endings
    1.txt           the chapters (one file or several: 1.txt, 2.txt, 3.txt)
    cover.webp      one picture, optional (.png or .jpg is fine too)
    picture.txt     where the picture comes from, needed if there is one
```

No other files. Look at [`example/g000-the-red-coat/`](example/g000-the-red-coat/) first. It is tiny, but it shows the format.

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
Plain text is the story. Every line is a paragraph.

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
- `[wore_coat]` remembers a choice, `{if wore_coat}` uses it later.

## 8. Pictures

Optional, one cover for each story. A story without a picture is fine.

- Only illustration, cartoon, anime or 3D style. **No real photographs, no real people, nobody who looks like a real person.**
- Clearly adult women, dressed. Elegant, daring clothes are fine. No nudity.
- Upright format, smaller than 400 KB.
- `picture.txt` says "made by Gemini", or gives the web address and the licence. Take pictures from the internet only if their licence allows it.
