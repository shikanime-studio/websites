# @shikanime-studio/encoders

Writes photos in formats that browsers can show but not write. It takes numbers
and gives the bytes of a file. [`images`](../images) knows the colors, and which
format can do what.

| Entry      | Gives                                                              |
| ---------- | ------------------------------------------------------------------ |
| `./jxl`    | `encodeJxl`: JPEG XL with 8 to 16 bits, in any color space, or HDR |
| `./avif`   | `encodeAvif`: AVIF with 8, 10 or 12 bits                           |
| `./errors` | `EncodeFailed`, and `TooManyPixels` for what does not fit          |

Import an entry when a photo is exported, not before: a program is 2.5 or 3.5 MB,
and is fetched for the first photo. Both block the thread that they run on, so
run them in a worker. The memory that they take is given back with every photo.

## Where the programs come from

**AVIF** is libavif, as [jSquash](https://github.com/jamsinclair/jSquash) builds
it. It has at most 2 GB of memory. From about 30 million pixels it has no room
for color as sharp as brightness, and keeps a quarter of it, as a usual JPEG
does. Beyond about 40 million it fails with `TooManyPixels`.

**JPEG XL** is `src/jxl.wasm`, which is
[libjxl](https://github.com/libjxl/libjxl) with the few functions of
`jxl/encoder.cpp` around it. The builds that others publish only write sRGB. It
is in the repository, so that nobody needs a C++ compiler to work on Fade. To
build it again, which takes a few minutes:

```sh
nix shell --inputs-from . nixpkgs#{emscripten,cmake,ninja} \
  -c packages/encoders/jxl/build.sh
```

The script names the version and the commit of libjxl. With the same `flake.lock`
it gives the same file, byte for byte. The licenses of what is in it are in
`jxl/licenses.txt`.

## Tests

`pnpm test` encodes generated pictures, and reads them back with the decoders of
others: jxl-oxide, which shares no code with libjxl, and that of jSquash.
