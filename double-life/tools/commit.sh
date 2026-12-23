#!/usr/bin/env bash
# Commit named paths behind the same lock the helpers use: tools/commit.sh "message" path...
set -eu
cd "$(dirname "$0")/.."
MSG="$1"; shift
exec 9>/tmp/double-life-finish.lock
flock 9
git add -- "$@"
git commit -q -m "$MSG" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01XJ9br5wADxYaxm3MeMwjU2" -- "$@" && git log --oneline | head -1
