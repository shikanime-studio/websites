---
sidebar_position: 4
---

# Tab bar

On a phone, the pages that people open most stand at the foot of the screen,
under the thumb.

```example
StudioTabBar phone
```

## When to use it

- In an app with more than one page, as the `tabs` of `StudioFrame`.
- Not for tools. An editor has those in a row of its own, above the bar.

## Options

```props
StudioTabBar
```

## Good to know

- Five tabs at most, **Home** first.
- Write labels of eight letters or fewer, or they don't fit a small phone.
- Give it the same pages on every page of the app. Grey one that can't be opened
  yet, with the reason in `disabledMessage`.
- Leave out what people seldom open, such as the guide. It is in the settings.
- It only shows on a narrow window. A wider one has the header's links.
