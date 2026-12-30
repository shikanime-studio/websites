---
sidebar_position: 9
---

# Facts

What is known of a thing, one line each: what it is on the left, the answer on
the right.

```example
StudioFacts
```

## When to use it

- For a few short facts: when, where, who.
- For many rows with several columns, use Astryx's `Table`.
- For text that people change, use fields.

## Options

```props
StudioFact
```

## Good to know

- Put each `StudioFact` in a `StudioFacts`.
- `label` is for what is told, and shows in capitals. `name` is for a person or
  a thing, and keeps its own letters.
- A long name is cut, so that the answer stays readable.
