#!/usr/bin/env bash
# Writes what the installed apps read to find a newer version, from the files of
# a release: `release.sh <version> <address of the files> <folder>`.
set -euo pipefail

version=$1 address=$2 folder=$3

# One system, with the file that takes the place of the app and its signature.
entry() {
  local system=$1 file=$2
  jq --null-input --arg system "$system" --arg url "$address/$file" \
    --rawfile signature "$folder/$file.sig" \
    '{($system): {url: $url, signature: ($signature | rtrimstr("\n"))}}'
}

{
  entry linux-x86_64 studio-companion-linux.AppImage
  entry darwin-aarch64 studio-companion-mac.app.tar.gz
  entry darwin-x86_64 studio-companion-mac.app.tar.gz
} | jq --slurp --arg version "$version" '{version: $version, platforms: add}'
