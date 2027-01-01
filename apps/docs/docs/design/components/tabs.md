---
position: 6
---

# Tabs

Several lists in one place, of which one shows.

```example
StudioTabs
```

## When to use it

- When people switch between a few lists of the same rank.
- For the pages of an app, use [the header](./header.md). For one choice in a
  form, use Astryx's `SegmentedControl`.
- Never in something that is behind a tab itself. See [one row of
  tabs](../foundations/layout.md#one-row-of-tabs).

## Options

```props
StudioTabs
```

## Good to know

- What is left keeps its state: a list is where it was when one comes back.
- To keep the tab in the address, so that a refresh and the back button respect
  it, give `selected` and `onSelect` what `useViewInAddress` returns.
- `value` is the same in every language, and `label` is what people read.
