#!/usr/bin/env bash
# Validate one story, add it to the index, update PROGRESS.md, commit and push. Safe to run from several helpers at once.
set -u
cd "$(dirname "$0")/.."
DIR="${1:?usage: tools/finish.sh content/stories/cNN/rNN-slug}"
DIR="${DIR%/}"
exec 9>/tmp/double-life-finish.lock
flock 9
python3 tools/story/promptfix.py "$DIR" --all
python3 tools/story/calm.py "$DIR"
python3 tools/story/msgsplit.py "$DIR"
node tools/finish.ts "$DIR" || exit 1
TITLE="$(sed -n 's/^title: *//p' "$DIR/story.txt" | head -1)"
ID="$(echo "$DIR" | sed -E 's#.*/(c[0-9]{2})/(r[0-9]{2})-.*#\1\2#')"
git add "$DIR" content/index.json content/INDEX.md PROGRESS.md
git commit -q -m "Story $ID: $TITLE" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01XJ9br5wADxYaxm3MeMwjU2" -- "$DIR" content/index.json content/INDEX.md PROGRESS.md || { echo "nothing new to commit"; exit 0; }
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
# One normal attempt. If GitHub refuses, the commit stays here and the next story carries it along.
# Duet works on main at the same time: take in its commits first, but only if they stay inside duet/.
git fetch -q origin main 2>/dev/null
if [ -z "$(git diff --name-only HEAD...origin/main | grep -v '^duet/')" ]; then
  git merge -q --no-edit -m "Take in Duet's new stories" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01XJ9br5wADxYaxm3MeMwjU2" origin/main || { git merge --abort; echo "merge with main failed, look at it"; }
else echo "LOOK: main has changes outside duet/, not merged"; fi
if timeout 60 git push -q -u origin "$BRANCH" "$BRANCH:main" 2>/tmp/double-life-push.log; then echo "pushed $ID"
else echo "committed $ID locally, push failed: $(tail -1 /tmp/double-life-push.log)"; fi
exit 0
