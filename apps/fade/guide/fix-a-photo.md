---
position: 11
group: Make a photo better
---

# Fix a photo

Find what's wrong with your photo, and what to do about it. Each fix takes a
minute, and you can combine them.

All of them start with the photo open. To take back one fix and keep the others,
give it a step of its own: press **Add step** under the photo, then **Whole
photo**, before you start.

## It's too dark or too bright

![A figure in a dark photo, and the same photo after raising the exposure.](./images/too-dark.webp)

1. Under **Light**, drag **Exposure** to the right for brighter, or to the left
   for darker.
2. If the bright parts lose their detail, drag **Highlights** to the left.
3. If the dark parts are still too dark, drag **Shadows** to the right.

![The sliders of Light, with the exposure raised.](./images/light.webp)

A RAW file has much more to bring back than a JPEG.

## It looks flat and gray

1. Under **Light**, drag **Contrast** a little to the right.
2. Drag **Blacks** to the left until the darkest place is almost black.
3. Under **Color**, raise **Vibrance**. It strengthens the pale colors, and
   leaves the strong ones alone.

## The colors are wrong

![A photo with a yellow cast, and the same photo in neutral colors.](./images/wrong-color.webp)

Lamps make a photo yellow, and shade makes it blue.

1. Look for something that is white or gray in reality.
2. Under **Color**, drag **Temperature** to the left if it looks yellow, or to
   the right if it looks blue.
3. If it's green or pink now, drag **Tint** until it isn't.

To check it without trusting your eyes, point at that place: in
[the scopes](./edit-photos.md#judge-colors-with-scopes), red, green and blue
should be about the same.

## Only one part is too bright or too dark

![A figure in front of a gray wall, and the same photo with the wall darker around the figure.](./images/one-part.webp)

1. After the last step, press **Add step**. Choose **Radial gradient** for a
   round part, or **Linear gradient** for a side, such as a sky.
2. Drag its shape on the photo to where you want it.
3. Change the light. Only that part follows.
4. To change everything around it instead, turn on **Invert mask**.

![A round mask on the photo, with its shape and a red veil over what it covers.](./images/gradient.webp)

For any other shape, add a **Brush** step and paint it, or [edit only some
colors](./edit-photos.md#edit-only-some-colors).

## It isn't straight, or there's too much around it

![A photo that is being cropped, with lines over it and the tools beside it.](./images/crop.webp)

1. In **Frame**, press **Crop photo**.
2. Drag the edges, or choose a **Shape** such as 1:1.
3. Drag **Straighten** until the horizon or a wall is level.

There is nothing to confirm: the photo is cropped at once. The frame goes away
when you edit something else, choose another step, or press **Escape** or **Crop
photo** again.

Or let Fade do it: under **Automatic crop**, press **Crop automatically**. It
straightens the photo and crops it to the people in it, also on
[many photos at once](./edit-several-photos.md#crop-many-photos-at-once).

What you cut off isn't lost. Press the **Crop** step to change it, or remove
that step.

## Something is in the way

![A cable that hangs into a photo, and the same photo without it.](./images/removed.webp)

1. In **Frame**, press **Heal spots**, then choose **Remove**.
2. Paint over all of it in one stroke.

It works best in front of something plain. See
[Remove an object](./edit-photos.md#remove-an-object) for the rest.

## It's grainy or a little soft

- **Grainy**, as at night: under **Noise reduction** in **Effects**, raise the
  sliders until the grain is gone, and stop before hair and cloth look smooth.
- **A little soft:** under **Sharpening** in **Effects**, look at the photo at
  full size, and raise it slowly. It can't save a photo that is out of focus.

## What's next

- [Retouch people](./retouch-people.md)
- [Edit several photos](./edit-several-photos.md) the same way
- [Export photos](./export.md)
