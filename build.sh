#!/bin/sh
# Build the browser game into dist/. Serve that folder over HTTP to play it.
set -eu
cd "$(dirname "$0")"
mkdir -p dist
blood build puzzlecats.web.main --target wasm32-unknown-unknown --emit cdylib -o dist/puzzlecats.wasm
cp web/page/index.html web/page/main.js dist/
