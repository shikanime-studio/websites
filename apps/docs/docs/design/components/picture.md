---
position: 23
---

# Picture

A picture, or someone's face, with a turning ring in its place until it is
there. One that can't be shown leaves an icon of the same size, and a face the
initials.

```example
StudioPicture
```

```example
StudioAvatar
```

## When to use it

- For every picture with an address, use `StudioPicture` instead of `img`. Lint
  refuses the other.
- For a person, use `StudioAvatar` instead of Astryx's `Avatar`. One without an
  address loads nothing, and may stay Astryx's.
- For a picture that the app draws itself, such as a module on a photo in Fade,
  put `StudioPictureLoading` in its place until it is drawn.

Don't use it for what is only the ground of a page, with words over it.

## Options

`StudioPicture` takes what an `img` takes. These are its own:

```props
StudioPicture
```

`StudioAvatar` takes every option of Astryx's `Avatar`, and one is wider:

```props
StudioAvatar
```

`StudioPictureLoading` has none:

```props
StudioPictureLoading
```

## Good to know

- Give `width` and `height`, or a size in `className`. The place is then as
  large from the start, and nothing around it moves.
- `className` and `style` are for the place. `object-fit` goes on to the picture
  in it.
- The ring waits a moment before it shows, so that what is quick doesn't flash.
  It stands still for who asked for less motion.
- Screen readers hear the words of the picture, and nothing of the ring.
