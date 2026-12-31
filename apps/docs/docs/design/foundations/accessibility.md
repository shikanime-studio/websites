---
position: 5
---

# Accessibility

Every part has to work with a finger, a keyboard and a screen reader, in both
themes and in every language. The shared parts already do. This page is what to
check in your own.

## What the law asks

The [European Accessibility Act](https://eur-lex.europa.eu/eli/dir/2019/882/oj)
has applied since 28 June 2025. How to meet it is in a standard,
[EN 301 549](https://accessible-eu-centre.ec.europa.eu/content-corner/digital-library/en-3015492021-accessibility-requirements-ict-products-and-services_en).
For the web that repeats WCAG 2.1, level AA.
France checks the same with its
[RGAA](https://accessibilite.numerique.gouv.fr/).

Every app aims at **WCAG 2.2, level AA**, which has all of 2.1 and what the next
version of the standard adds. The law leaves out very small companies that offer
services. The apps meet its rules all the same.

## See it

- Text has a contrast of at least 4.5, and a line that matters 3. The
  [colors](./color.md) have it, so use them in the pairs that they're made for.
- Say nothing with color alone.
- What moves by itself comes to rest within five seconds. Only what says that one
  has to wait goes on for longer.
- Let a text wrap, and give its box no fixed height: people set letters and lines
  further apart to read them.
- An icon without a word says in a bubble what it does.
  [`StudioIconButton`](../components/icon-button.md) does so by itself.

## Reach it

- What can be pressed is a button or a link, so that a keyboard reaches it.
- Astryx's keys get larger for a finger by themselves. Give your own at least 36
  pixels.
- Keep the line around what has the focus.
- What is dragged can also be moved with the arrow keys, or with a slider.
- What scrolls by itself, such as a wide table, takes the focus and has a name.
  Tables in Markdown do so by themselves.
- The first key of a page is `StudioSkip`, which leads past the header to the
  page. `StudioHeader` has it. A page with a header of its own puts it first, and
  gives its `main` the `id` `PageId`.
- Nothing works by hovering alone: a phone can't.

## Hear it

- One `h1` a page, headings in order, and one `main`.
- Give each page a title of its own, "Settings - Fade", with `pageHead` or
  `studioPageHead` of `packages/foundation/src/head.ts`.
- The name of a key has the words that are shown on it, so that who speaks to
  their device can say them.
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

## Check it

`testOnPhones` checks every page that it is given, in light and in dark, on a
phone and on a computer: the rules of
[axe](https://github.com/dequelabs/axe-core), the contrast of each text on the
ground that it stands on, what never rests, text that is cut off once it is
spaced out, and the way of the Tab key through the page.

For a page or a window that takes steps to reach, call `expectAccessible` and
`expectKeyboard` of `packages/config/src/accessible-page.ts` once it is open.

A program finds only a part of what can be wrong. Before a new kind of part goes
in, use it once with the keyboard alone, and once with a screen reader: TalkBack
on Android, VoiceOver on a Mac or an iPhone, NVDA on Windows.
