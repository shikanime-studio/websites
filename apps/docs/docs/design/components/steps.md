---
sidebar_position: 12
---

# Steps

The steps from a start to an end. A step that is done is dark, the one under way
is orange, and the rest are lines.

```example
StudioSteps
```

## When to use it

- For something with a few known steps, such as a shoot from its request to its
  photos.
- For work whose length is known, use Astryx's `ProgressBar`.

## Options

```props
StudioSteps
```

## Good to know

- One step at most is `current`. When all is done, none is.
- `label` says what moves along the steps. Screen readers say it first.
- On a phone the steps stand in pairs.
