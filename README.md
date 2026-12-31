# puzzleCats

A puzzle platformer in the spirit of The Lost Vikings, written in [Blood](https://github.com/anomalyco/blood) and played in the browser. Three cats have to reach the end of each of its four levels together:

- **Miuki** is heavy. He pushes boxes, holds down floor plates, flattens traps and pulls levers.
- **Missy** has long legs. She stretches across gaps as a bridge, reaches high switches, and charms animals.
- **Cranti** has sharp claws. She jumps, climbs scratching posts, and swipes at rats and ropes.

## Setup

Needs Clang 16+ and `wasm-ld` (the `lld` package) on Linux, or Xcode Command Line Tools on macOS 15+ (Apple Silicon).
Blood is pre-alpha, so install the version this project was set up with, 0.0.28:

```sh
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/v0.0.28/tools/install/install.sh
sh install.sh --version 0.0.28
export PATH="$HOME/.blood/bin:$PATH"
```

## Play

```sh
./build.sh
python3 -m http.server -d dist
```

Then open http://localhost:8000.

## Develop

```sh
blood check
blood lint
blood test
```

- `game/` is the rules: the level maps (`level.blood`), and movement, skills and gadgets (`game.blood`). It never draws, so `blood test` can play every level from start to finish.
- `web/` draws the game and exports it to the page. `web/page/` is the page itself, with the drawn cats and world in `web/page/cats/` and `web/page/world/`. `web/moves.blood` lists each animal and object picture's frame size, feet position and speed, and `web/room.blood` builds the room from repeating pieces.

To add a level, draw its map in `MAPS`, raise `LEVELS`, and list in `wires` which gadgets open which doors. Then give it hints in `web/draw.blood`, a button in `web/page/index.html` and a playthrough in `game/game_tests.blood`.

## Versions

Every push to GitHub gets the next version number as a tag (`v1`, `v2` and so on), whichever branch it is on. There is nothing to edit: `.github/workflows/version.yml` does it. The game shows its version beside its name, so push first, then run `./build.sh` to get the new number. To go back to an old version, run `git checkout v1` and build.
