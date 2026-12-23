#!/usr/bin/env bash
# Packs the finished stories, builds the web app and the APK. Usage: tools/android/build-apk.sh [version] [code]
set -euo pipefail
cd "$(dirname "$0")/../.."
VERSION="${1:-$(node -p "require('./package.json').version")}"
CODE="${2:-$(git rev-list --count HEAD)}"
[ -x .android-build/deps/aapt2 ] || python3 tools/android/fetch-deps.py
node tools/pack.ts
npx vite build | tail -1
python3 tools/android/build_apk.py --out "release/Folio.apk" --version "$VERSION" --code "$CODE"
