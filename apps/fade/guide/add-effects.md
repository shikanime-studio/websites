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

An effect is on this device, until you
[sync it](./modules.md#have-a-module-on-your-other-devices). A photo that uses an
effect which is not here is shown without it. Its settings stay, for when you add
the effect.

## Make an effect from a picture

Put paper, dust, a light leak or a frame over your photos, without any code.

1. Open a photo, and go to **Your effects**, the last of the tools in
   **Effects**.
2. Press **Add effect**, then **From a picture**, and choose the picture. Your
   photo has it at once.
3. Choose how the picture goes over the photo. Fade already chose what fits it
   most often:
   - **Texture**: what is brighter than gray lightens the photo, and what is
     darker darkens it. For paper and scratches.
   - **Light**: only what is bright shows. For dust and light leaks on black.
   - **Dark**: only what is dark shows. For ink and stains on white.
   - **Cover**: the picture as it is. For a frame with a clear middle.
4. Move **Strength**, **Size** and **Turn**.

![A photo with an orange light leak at its top, and the effect with its picture, the four ways to lay it over the photo and its sliders](./images/picture-effect.webp)

A picture stands or lies as your photo does, and covers all of it. **Choose
another** puts another picture in the same effect, also in photos that use it.

You can also start without a photo: open **Modules**, and press **Effect from a
picture**.

Fade keeps a smaller copy of the picture in this browser, and with the effect in
your Boites if you sync it. Nobody else gets it, unless you share the effect.

## Change an effect by asking

Say what an effect should do differently, and the assistant changes it. You see
no code. It uses the model of [Ask for an edit](./ask.md): that of your browser,
or one at a provider where you sign in.

1. Open a photo, then **Modules**, and press an effect that has the tag **To
   add** or **Added by you**.
2. Under **Change it by asking**, type what you want, such as "keep the colors of
   the light parts". Fade tries what the model makes, and has it mend its
   mistakes.
3. Look at the new version on your photo, and move its sliders. Ask again to go
   on from there, or press **Undo**.
4. Press **Keep**. It's then one of your effects, under **Effects**.

An effect that somebody else made stays as it is, and yours says what it was made
from. One of your own is replaced, also in photos that use it.

With a model at a provider, what you write and the code of the effect are sent
there, and no photo. One change can take up to six asks of a daily limit. The
model can't see your photo either, so tell it what to do and not what looks
wrong.

## Write an effect

The code of the effect opens beside the photo, and the photo follows as you type.
When the code doesn't work, Fade says why and in which line. Until it does, the
effect stays as it last was.

An effect can work in several passes, each of which goes on from what the ones
before it drew. The example **melt** does, to sort pixels by brightness.

Write how to use it in `guide`, a paragraph a line. People read that behind the
**?** of your effect, as plain text.

What the code can use is in the README of
[`packages/effects`](https://github.com/shikanime-studio/websites/tree/main/packages/effects).

## Give an effect away

Press **Save as a file**, and send the file. To let everyone add it,
[share it](./modules.md#share-a-module-of-your-own). To take an effect away from here,
press its **Delete** button. If it's synced, it goes from your other devices too.
Your photos keep its settings.

## What an effect can do

An effect can only change how photos look. It can't get at your photos' files,
your account, the network or the rest of Fade, so it's safe to try one from
somebody you don't know.

The worst that it can do is to be slow. Fade switches off what takes too long to
draw, and says so. On some computers the screen can stand still for a moment
first.

## What's next

- [Turn modules off](./modules.md#turn-modules-off)
