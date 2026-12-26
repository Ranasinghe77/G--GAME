#!/usr/bin/env bash
# Packs the checker into one file, so that gemini/ needs nothing from outside its own folder.
set -eu
cd "$(dirname "$0")/.."
npx rolldown tools/gemini-check.ts --platform node --format esm --file ../gemini/check.mjs
