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
| cards with a picture            | `StudioCardsLoading`                     |
| a list                          | `StudioRowsLoading`                      |
| a form under its title          | `StudioFormLoading`                      |
| a picture, or someone's photo   | `StudioPicture`, `StudioAvatar`          |
| a photo, a tool, an answer      | `StudioLoading`                          |
| one panel of known height       | `StudioBlockLoading`                   |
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

### `StudioCardsLoading`

```props
StudioCardsLoading
```

### `StudioRowsLoading`

```props
StudioRowsLoading
```

### `StudioFormLoading`

```props
StudioFormLoading
```

### `StudioTogether`

```props
StudioTogether
```

### `StudioNotYet`

```props
StudioNotYet
```

### `StudioStillComing`

```props
StudioStillComing
```

### `StudioWaits`

```props
StudioWaits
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
- An app gives these to `Loaded` or `Part` as `waiting`, which also say when it
  fails: see [Waiting](../patterns/waiting.md). Lint refuses them elsewhere.
- An app never draws an outline of its own. One that is missing is added here.
- Give `label` when it can be told what is loading.
