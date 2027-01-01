#!/usr/bin/env bash
# Makes the icons of the app from the drawings, with `rsvg-convert` of librsvg.
# Apple draws the corners and the room around an icon into it, which Windows and
# Linux don't. What stands in the menu bar is black only, as the Mac colors it,
# and has wider gaps, as it is small.
set -euo pipefail

cd "$(dirname "$0")"
made=$(mktemp -d)
trap 'rm -r "$made"' EXIT

draw() {
  rsvg-convert --width 1024 --output "$made/$1.png" "$1.svg"
  npx --yes @tauri-apps/cli@2.13.1 icon --output "$made/$1" "$made/$1.png"
}

draw mac
cp "$made/mac/icon.icns" .
draw icon
cp "$made/icon/icon.ico" "$made/icon/icon.png" .
rsvg-convert --height 36 --output menu.png menu.svg
