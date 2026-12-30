#!/usr/bin/env bash
# Builds ../src/jxl.wasm from libjxl. Run it from the repository, which says
# with its flake.lock which compiler to use:
#
#   nix shell --inputs-from . nixpkgs#{emscripten,cmake,ninja} \
#     -c packages/encoders/jxl/build.sh
set -euo pipefail

version=v0.13.0
commit=5a7da83447212fe4900fc29ce97430b881caa67e

here=$(cd "$(dirname "$0")" && pwd)
work=${JXL_BUILD_DIR:-$(mktemp -d)}
export EM_CACHE=$work/cache
mkdir -p "$EM_CACHE"

if [ ! -d "$work/libjxl" ]; then
  git clone --quiet --depth 1 --branch "$version" \
    https://github.com/libjxl/libjxl.git "$work/libjxl"
  git -C "$work/libjxl" submodule update --quiet --init --depth 1 \
    third_party/{brotli,highway,skcms}
fi
if [ "$(git -C "$work/libjxl" rev-parse HEAD)" != "$commit" ]; then
  echo "$version of libjxl is not the commit that was reviewed" >&2
  exit 1
fi

emcmake cmake -G Ninja -S "$here" -B "$work/build" \
  -DCMAKE_BUILD_TYPE=Release -DLIBJXL="$work/libjxl"
ninja -C "$work/build" encoder
install -m 644 "$work/build/encoder.wasm" "$here/../src/jxl.wasm"
sha256sum "$here/../src/jxl.wasm"
