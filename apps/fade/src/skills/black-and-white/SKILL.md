---
name: black-and-white
description: Turns a photo into a black and white one with depth, and not just without color. Use it for black and white, monochrome or grayscale.
---

# Black and white

1. Take the color out with `color.saturation` -1.
2. What was told apart by its color may now be the same gray. The brightness of
   each color still counts, so set that first:
   - `mixer.orangeBrightness` 0.1 to 0.25 makes skin brighter.
   - `mixer.blueBrightness` -0.2 to -0.5 makes a blue sky dark.
   - `mixer.greenBrightness` up to 0.2 makes leaves brighter.
3. Give it depth: `light.contrast` 0.15 to 0.3, `light.blacks` -0.1 to -0.2, and
   `light.whites` 0.1 to 0.2.
4. `presence.clarity` up to 0.2 for buildings and landscapes. Not for faces.
5. Look at it. There should be something nearly black and something nearly white,
   and a face must not be gray.
