# Fade

Develops photos in the browser. It opens a folder on your computer, draws JPEG
and Fujifilm RAW files on your graphics card, and exports the result. The photos
stay on your computer, unless you sync a folder or let an assistant see
them.

**Live:** <https://fade.shikanime.studio>

- Five workspaces: Library, Frame, Color, Effects and Export, on a phone as well
  as in a wide window.
- Scopes: levels, waveform, RGB parade and vectorscope, with the color under the
  pointer marked on them.
- Edits as a graph of steps, for the whole photo, behind a mask or for a range
  of colors, which can split in branches and blend again. With presets, and
  copying from photo to photo.
- Color wheels, an RGB mixer, and curves over tones, hues and saturation.
- Every edit is a version. Go back to any of them, or fork from it.
- Export to JPEG, WebP or PNG, at full size or smaller.
- After a refresh the same folder and photo are open again. When the browser
  wants to ask first, one button does it.
- A folder can be synced with a drive in Transfert: photos go up, edits go both
  ways. A folder of the drive can be opened like one on the computer.
- An assistant such as Claude can look at the open folder, and edit it if you
  choose so. Its edits can be undone, and it asks before it saves a file.

## Run it

```sh
pnpm install    # once, at the root of the repository
pnpm dev        # http://localhost:3000
pnpm lint
pnpm test       # Vitest
pnpm test:e2e   # Playwright
```

It needs a browser with WebGPU. Where folders can't be opened, as in Safari and
Firefox, it keeps copies of the photos you choose.
Nothing has to be set up, except for signing in.

## Documentation

- [Using Fade](../docs/docs/products/fade/index.md)
- [Technical](../docs/docs/products/fade/technical.md): settings, where things
  are, common changes, deploying
- [Architecture](../docs/docs/products/fade/architecture.md): the worker, the
  edit model, drawing
- [`packages/images`](../../packages/images/README.md): reading and drawing
  photos
- [`packages/vfs`](../../packages/vfs/README.md): reading files, wherever they
  are
- [`packages/fade-mcp`](../../packages/fade-mcp/README.md): the program that
  connects an assistant
