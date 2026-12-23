#!/usr/bin/env bash
# Validate one story, add it to the index, update PROGRESS.md, commit and push. Safe to run from several helpers at once.
set -u
cd "$(dirname "$0")/.."
DIR="${1:?usage: tools/finish.sh content/stories/cNN/rNN-slug}"
DIR="${DIR%/}"
exec 9>/tmp/double-life-finish.lock
flock 9
node tools/finish.ts "$DIR" || exit 1
TITLE="$(sed -n 's/^title: *//p' "$DIR/story.txt" | head -1)"
ID="$(echo "$DIR" | sed -E 's#.*/(c[0-9]{2})/(r[0-9]{2})-.*#\1\2#')"
git add "$DIR" content/index.json content/INDEX.md PROGRESS.md
git commit -q -m "Story $ID: $TITLE" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01XJ9br5wADxYaxm3MeMwjU2" -- "$DIR" content/index.json content/INDEX.md PROGRESS.md || { echo "nothing new to commit"; exit 0; }
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
for wait in 0 2 4 8 16; do
  sleep "$wait"
  if git push -q -u origin "$BRANCH" 2>/tmp/double-life-push.log; then echo "pushed $ID"; exit 0; fi
done
echo "committed $ID, but the push did not go through yet (the next story will push it too): $(tail -1 /tmp/double-life-push.log)"
exit 0
