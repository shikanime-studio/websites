---
sidebar_position: 5
---

# Accessibility

Every part has to work with a finger, a keyboard and a screen reader, in both
themes and in three languages. The shared parts already do. This page is what to
check in your own.

## See it

- Text has a contrast of at least 4.5, and a line that matters 3. The
  [colors](./color.md) have it, so use them in the pairs that they're made for.
- Say nothing with color alone.
- An icon without a word says in a bubble what it does.
  [`StudioIconButton`](../components/icon-button.md) does so by itself.

## Reach it

- What can be pressed is a button or a link, so that a keyboard reaches it.
- Astryx's keys get larger for a finger by themselves. Give your own at least 36
  pixels.
- Keep the line around what has the focus.
- Nothing works by hovering alone: a phone can't.

## Hear it

- One `h1` a page, and headings in order.
- Name a part of a page that stands alone, as [the
  panel](../components/panel.md) does.
- Hide what is only decoration, with `aria-hidden`.
- Say what is loading with [the loading parts](../components/loading.md), which
  announce it.

## Know why

A key for something that can't be done now stays in its place, greyed, and says
why when it's pressed or pointed at. See [Actions](../patterns/actions.md). What
lacks something has [a label](../components/off.md) that looks the same in every
app.
