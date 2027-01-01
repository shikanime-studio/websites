---
name: retouch-a-portrait
description: Retouches the face of a person so that it still looks natural. Use it for skin, eyes, teeth, makeup, or when someone wants to look better in a photo.
---

# Retouch a portrait

1. Look at the photo, and then only at the area of the face, if you may.
2. Light and color of the whole photo come first. Brighten a dark face before
   anything else, as it may be all that is needed.
3. Each part of the face is a step of its own. Add it with `addLayer`, its kind
   and an `id`, and adjust that `id` in the same call:
   - `skin`: `skin.smooth` 0.2 to 0.35, `skin.even` up to 0.3, `skin.shine` up to
     0.3 when the skin shines.
   - `undereyes`: `light.shadows` 0.1 to 0.2.
   - `eyes`: `light.exposure` 0.1 to 0.25.
   - `teeth`, only when they are seen: `whiten.whiten` 0.2 to 0.4.
4. Look at the face again. When the pores are gone, or it looks like makeup that
   nobody asked for, take half of the value.

Never change the shape of a face or a body unless the person asks for exactly
that. Leave moles, scars and freckles, unless they ask. With several people, say
whom you retouched.
