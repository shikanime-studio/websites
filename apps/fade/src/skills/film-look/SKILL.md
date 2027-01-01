---
name: film-look
description: Makes a photo look as if it was taken on film. Use it for an analog, vintage, retro, faded or cinematic look.
---

# Look like film

Film is soft in the lights, and never fully black. Build it from little of each:

1. `light.contrast` -0.1 to 0.1, `light.highlights` -0.2 to -0.35, and
   `light.blacks` 0.1 to 0.25 for a faded black.
2. `color.saturation` -0.1 to -0.2. Skin stays as it is.
3. A little color in the shadows and the lights with `colorTone.shadowsHue`,
   `colorTone.shadowsAmount`, `colorTone.highlightsHue` and
   `colorTone.highlightsAmount`. A hue goes from 0 to 1 around the circle: 0.08
   is orange, 0.5 is teal. Amounts of 0.05 to 0.15 are enough.
   - Warm and faded, as from an old album: orange lights, and shadows left alone.
   - Cinematic: orange lights, teal shadows.
4. `grain.amount` 0.15 to 0.3. More of it with little light in the photo.
5. `vignette.amount` only when asked for.

Before you begin, check whether `list_modules` has a preset that is already what
the person describes.
