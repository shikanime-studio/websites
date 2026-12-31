# Encoders

Writes photos as JPEG XL and AVIF, with programs in WebAssembly.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- `src/jxl.wasm` is built by `jxl/build.sh`. Never edit it, and don't build it
  again unless the task asks for it.
- Import an entry only when a photo is exported: each is 2.5 to 3.5 MB.
- Both block the thread. Run them in a worker.
