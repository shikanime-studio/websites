# Fade

Develops photos in the browser. It gathers photos in projects, draws JPEG, Sony
RAW and Fujifilm RAW files on your graphics card, and exports the result. The
photos stay on your computer, unless you sync or share a project, open them on another
device of yours, or let an assistant see them.

**Live:** <https://fade.shikanime.studio>

- Projects: photos from one or several folders, the browser or a drive, with
  edits of their own in each.
- One page for all photos and for one: a press opens a photo in place, a tick
  chooses it, and the tools around them stay, in groups that fold. Export is one
  of them. On a phone the groups are a row under the photo.
- Ways to choose between photos: one at a time, two head to head, or several at
  once, up close at the same spot.
- Panels as tabs that are dragged anywhere, and layouts to choose by their
  picture or to step through with a held key: for choosing, color or export, and
  those saved under a name.
- Scopes: levels, waveform, RGB parade and vectorscope, with the color under the
  pointer marked on them.
- Edits as a graph of steps, for the whole photo, behind a mask or for a range
  of colors, which can split in branches and blend again. Every edit is a step,
  the crop too, with a name to change and a preview of the photo up to there.
  They can be copied from photo to photo.
- Presets under the photo, each drawn on it. Pointing at one tries it, a press
  keeps it, and what was edited can be saved as a preset.
- Removing objects, covered with what is around them in the photo.
- Shaping by hand: a stroke pushes, enlarges or shrinks what is under it.
- Masks of the people in a photo: one or all of them, by skin, hair, clothes or
  backdrop. They are found on your own device.
- Removing everyone in the background with one press.
- Wigs without plastic shine and loose strands, and a lamp that lights the scene
  again.
- Skin retouching: smoothing that keeps texture, an even tone, less shine,
  softer lines, and blemishes and lint that are found and covered.
- The shape of faces with sliders, for everyone or one person: width, jaw, chin,
  eyes, nose, mouth and smile.
- The shape of bodies in the same way: shoulders, waist, hips, arms and legs.
- Whiter eyes and teeth, and makeup from lips to
  eyeliner.
- Another color for hair, clothes and eyes, also a much lighter one.
- Several photos chosen by touch, mouse or keys are edited together, and one
  press undoes it on all of them.
- A shoot is sorted on your own device: blur, closed eyes, copies and photos
  that are nearly the same are found, each photo gets a quality, and the best
  are suggested to edit first. Photos can take the light and colors of one of
  them.
- Photos get stars and marks with one key or tap. The library is filtered,
  and ordered by those, by name, by edits and by what was found.
  They are kept in the photo itself, where other apps find them too, or in a
  TIFF beside a RAW.
- Color wheels, an RGB mixer, and curves over tones, hues and saturation.
- Every effect and color tool is a plugin that can be switched off.
- Effects of your own, written in TypeScript while the photo follows. They are
  sealed off: all they can do is change how photos look.
- Every edited photo of a folder on the computer is saved by itself as a TIFF
  beside the original, with all its edits in it. They go where the folder goes.
- Every edit is a version. Go back to any of them, or fork from it. Pin those
  that matter, and write notes on them. The version you exported says when.
- A text or a logo as a watermark on every photo that is exported, dragged to
  its place on the photo.
- Fade starts with your projects. After a refresh the same project, photo and
  filter are open again. When the browser
  wants to ask first, one button does it.
- Any project can be synced with Boites: photos, stars and edits go both ways. It
  can also be made of a folder of a drive.
- Any project can be shared: invited people work on the same photos, or only look
  at them.
- A folder of a computer can be opened on another device of the same person,
  such as a phone, while Fade is open on both. The photos go straight from one
  to the other.
- A page that tries what the browser can do, says what to do about the rest, and
  compares it with other browsers.
- Troubleshooting, a module that is off at first: whether something is wrong and
  what helps, a restart of the photo engine, and a report to copy that names no
  photo. Graphs show the last minute, how smooth a drag is and the storage
  used. Errors and how long each thing takes come last.
- Keyboard shortcuts that can be changed in the settings.
- In English, French and Japanese.
- A guide with pictures, in a tab of its own. It opens without a
  connection. In English only.
- An assistant such as Claude can look at the open project, and edit it if you
  choose so. Its edits can be undone, and it asks before it saves a file.

## Run it

```sh
pnpm install    # once, at the root of the repository
pnpm dev        # http://localhost:3000
pnpm lint
pnpm test       # Vitest
pnpm test:e2e   # Playwright
pnpm pictures   # takes the pictures of the guide and of the news again
```

It needs a browser with WebGPU. Where folders can't be opened, as in Safari and
Firefox, it keeps copies of the photos you choose.
Nothing has to be set up, except for signing in.

## Documentation

- [Using Fade](./guide/index.md)
- [Developing it](../docs/docs/products/fade/develop.md): settings, common
  changes, deploying
- [Source map](../docs/docs/products/fade/source-map.md): where things are
- [Architecture](../docs/docs/products/fade/architecture.md): the worker, the
  edit model, drawing
- [`packages/images`](../../packages/images/README.md): reading and drawing
  photos
- [`packages/effects`](../../packages/effects/README.md): writing an effect, and
  how it is sealed off
- [`packages/people`](../../packages/people/README.md): finding the people in a
  photo
- [`packages/plugins`](../../packages/plugins/README.md): starting and stopping
  what Fade is made of
- [`packages/guide`](../../packages/guide/README.md): the guide inside Fade
- [`packages/vfs`](../../packages/vfs/README.md): reading files, wherever they
  are
- [`packages/mcp`](../../packages/mcp/README.md): what an assistant can ask of
  every app
- [`packages/companion`](../../packages/companion/README.md): the program on a
  computer that connects assistants and cameras
