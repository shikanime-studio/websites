#!/usr/bin/env bash
# Makes the icons of a Mac from the drawings, with `rsvg-convert` of librsvg.
# Apple draws the corners and the room around an icon into it, which the others
# don't. What stands in the menu bar is black only, as the Mac colors it, and has
# no fine lines.
set -euo pipefail

cd "$(dirname "$0")"
made=$(mktemp -d)
trap 'rm -r "$made"' EXIT

rsvg-convert --width 1024 --output "$made/mac.png" mac.svg
npx --yes @tauri-apps/cli@2.13.1 icon --output "$made" "$made/mac.png"
cp "$made/icon.icns" .
rsvg-convert --height 36 --output menu.png menu.svg
