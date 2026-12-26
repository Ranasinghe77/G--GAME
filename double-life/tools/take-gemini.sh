#!/usr/bin/env bash
# Takes Gemini's stories from the branch gemini-stories, and nothing else. The branch is never merged and nothing in it is run.
#   bash tools/take-gemini.sh          report only
#   bash tools/take-gemini.sh --take   copy the story files into gemini/stories (then commit them)
set -eu
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
SRC="${GEMINI_REF:-origin/gemini-stories}"
[ -n "${GEMINI_REF:-}" ] || git fetch -q origin gemini-stories:refs/remotes/origin/gemini-stories
BASE=$(git merge-base HEAD "$SRC")
OK='^gemini/stories/g[0-9]{3}-[a-z0-9-]+/([0-9]+[a-z0-9_-]*\.txt|story\.txt|picture\.txt|[a-z0-9_-]+\.(webp|png|jpe?g))$'

echo "Changed by Gemini, but not a story file (ignored):"
git -c core.quotePath=false diff --no-renames --name-status "$BASE" "$SRC" | awk -F'\t' -v ok="$OK" '$2 !~ ok {print "  " $0; n++} END {if (!n) print "  nothing"}'

GOOD=(); SKIP=0
while IFS=$'\t' read -r META NAME; do
  read -r MODE _ _ SIZE <<<"$META"
  [[ "$NAME" =~ $OK ]] || continue
  if [ "$MODE" != 100644 ] && [ "$MODE" != 100755 ]; then echo "  refused, not a normal file: $NAME"; SKIP=1; continue; fi
  if [ "$SIZE" -gt 409600 ]; then echo "  refused, larger than 400 KB: $NAME"; SKIP=1; continue; fi
  GOOD+=("$NAME")
done < <(git -c core.quotePath=false ls-tree -r -l "$SRC" -- gemini/stories)
echo "Story files that can be taken: ${#GOOD[@]}"
[ "${1:-}" = --take ] && [ "${#GOOD[@]}" -gt 0 ] || exit 0
for NAME in "${GOOD[@]}"; do
  mkdir -p "$(dirname "$NAME")"
  git cat-file blob "$SRC:$NAME" > "$NAME"
done
echo "Copied. Now check them with our own checker:"
(cd double-life && node tools/gemini-check.ts --all)
