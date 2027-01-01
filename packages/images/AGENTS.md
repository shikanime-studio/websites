# Images

Reads, changes and draws photos: JPEG, RAW and TIFF, on WebGPU. Fade draws with
it.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- A mistake here can damage someone's photo. Change bytes of a file only through
  `src/codec`, and keep the tests that read a file back.
- To add an effect, follow "Common changes" in
  `apps/docs/docs/products/fade/develop.md`. It starts in
  `packages/effects/own`.
- Never write in `src/engine/made` by hand. It is made from
  `packages/effects/own`, by its tests.
- The `id` of a plugin and the names of its settings are saved in people's
  edits. Never change them.
- Functions with `"use gpu"` become shaders. Inside, use only what the plugins
  beside it use: `d` and `std` of TypeGPU.
- A field of a struct can't have a name that WGSL reserves, such as `from`.
- Numbers of a file format are named constants, not options.
