#!/bin/sh
# Build the browser game into dist/. Serve that folder over HTTP to play it.
set -eu
cd "$(dirname "$0")"
mkdir -p dist
blood build puzzlecats.web.main --target wasm32-unknown-unknown --emit cdylib -o dist/puzzlecats.wasm
cp -R web/page/. dist/

# Show the version in the page's title bar. GitHub numbers each push (.github/workflows/version.yml),
# so work that isn't pushed yet shows the version it started from.
git fetch --quiet --tags origin || echo "Couldn't fetch the version numbers, using the ones already here." >&2
version=$(git describe --tags --match 'v[0-9]*' --abbrev=0 2>/dev/null || true)
if [ -z "$version" ]; then
    label="Unnumbered build"
elif [ "$(git rev-parse "$version^{commit}")" = "$(git rev-parse HEAD)" ] && [ -z "$(git status --porcelain)" ]; then
    label="Version ${version#v}"
else
    label="Version ${version#v} with changes"
fi
sed "s/__VERSION__/$label/" web/page/index.html > dist/index.html
echo "$label"
