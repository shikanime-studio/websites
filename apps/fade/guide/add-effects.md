---
position: 43
group: Make Fade yours
---

# Add your own effects

Fade can draw photos with effects that you write, or that someone gives you. You
get their sliders among those of the other effects.

## Before you begin

- A [browser that edits photos](./index.md#supported-browsers)
- To write one, a little TypeScript. To add one, only its file.

## Add an effect

1. Open a photo, and go to **Your effects**, the last of the tools in
   **Effects**.
2. Press **Add effect**, and choose an example to start from or a file.
3. Move its sliders. Masks, presets, copying, versions and exports work with it
   as with the effects of Fade.

An effect is kept in this browser, and is not synced. A photo that uses an effect
which is not here is shown without it. Its settings stay, for when you add the
effect.

## Write an effect

The code of the effect opens beside the photo, and the photo follows as you type.
When the code doesn't work, Fade says why and in which line. Until it does, the
effect stays as it last was.

An effect can work in several passes, each of which goes on from what the ones
before it drew. The example **melt** does, to sort pixels by brightness.

What the code can use is in the README of
[`packages/effects`](https://github.com/shikanime-studio/websites/tree/main/packages/effects).

## Give an effect away

Press **Save as a file**, and send the file. To let everyone add it,
[share it](./modules.md#share-a-module-of-your-own). To take an effect away from here,
press its **Delete** button. Your photos keep its settings.

## What an effect can do

An effect can only change how photos look. It can't get at your photos' files,
your account, the network or the rest of Fade, so it's safe to try one from
somebody you don't know.

The worst that it can do is to be slow. Fade switches off what takes too long to
draw, and says so. On some computers the screen can stand still for a moment
first.

## What's next

- [Turn modules off](./modules.md#turn-modules-off)
