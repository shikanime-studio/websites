---
position: 11
---

# Status

A light, and the word for it. Orange is on, grey is off, and what runs right now
blinks twice as it starts.

```example
StudioStatus
```

## When to use it

- For the state of one thing: open, delivered, sharing.
- For how many or what kind, use Astryx's `Badge`.
- For how far something is, use [steps](./steps.md).

## Options

### `StudioStatus`

```props
StudioStatus
```

### `StudioLight`

```props
StudioLight
```

## Good to know

- `StudioLight` is the light alone. Screen readers skip it, so words near it
  have to say the same.
- Only use `running` for what goes on at this moment.
