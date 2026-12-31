# puzzleCats

A cat puzzle game written in [Blood](https://github.com/anomalyco/blood).

## Setup

Needs Clang 16+ on Linux, or Xcode Command Line Tools on macOS 15+ (Apple Silicon).
Blood is pre-alpha, so install the version this project was set up with, 0.0.28:

```sh
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/v0.0.28/tools/install/install.sh
sh install.sh --version 0.0.28
export PATH="$HOME/.blood/bin:$PATH"
```

## Develop

```sh
blood check
blood lint
blood test
blood run
```
