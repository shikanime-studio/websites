---
position: 13
---

# Loading

What shows until the rest is there. A page is never blank, and never says that
there is nothing before it knows.

```example
StudioLoading
```

## When to use it

| What is waited for              | Use                                      |
| ------------------------------- | ---------------------------------------- |
| the next page                   | `StudioPageLoading`, through the router  |
| what stands under a known title | `StudioContentLoading`                   |
| a list or panel of known shape  | Astryx's `Skeleton` in `StudioWaiting`   |
| a picture, or someone's photo   | `StudioPicture`, `StudioAvatar`          |
| a photo, a tool, an answer      | `StudioLoading`                          |
| one panel or form of known height | `StudioBlockLoading`                   |
| the work of a button            | its own `isLoading`                      |

## Options

### `StudioLoading`

```props
StudioLoading
```

### `StudioWaiting`

```props
StudioWaiting
```

### `StudioBlockLoading`

```props
StudioBlockLoading
```

### `StudioContentLoading`

```props
StudioContentLoading
```

### `StudioPageLoading`

```props
StudioPageLoading
```

## Good to know

- `StudioLoading` waits a moment before it shows, so that what is quick doesn't
  flash.
- Keep the title of the page outside, or it goes away while its content loads.
- An app gives these to `Loaded` or `Part`, which also say when it fails: see
  [Waiting](../patterns/waiting.md).
- Give `label` when it can be told what is loading.
