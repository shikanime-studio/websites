---
sidebar_position: 1
---

# Color

There are nine colors, each with a value for light and one for dark. They're all
in `packages/design/src/theme/palette.ts`, the one place to change them.

```example
Colors
```

## Which color to use

| Color        | For                                                |
| ------------ | -------------------------------------------------- |
| `canvas`     | the ground of a page                               |
| `surface`    | a raised or pointed-at part                        |
| `ink`        | text                                               |
| `muted`      | second-rank text and labels                        |
| `hairline`   | the lines of the frame                             |
| `outline`    | the edge of a field, which is seen without text    |
| `signal`     | filling with orange                                |
| `on-signal`  | writing on the orange                              |
| `signal-ink` | writing in orange. It's darker on a light ground   |

## In code

| Where                | Write                                                   |
| -------------------- | ------------------------------------------------------- |
| Tailwind, in an app  | `bg-body`, `bg-surface`, `text-primary`, `text-secondary`, `border-border` |
| Tailwind, for orange | `bg-accent-bg` to fill, `text-accent` to write          |
| CSS                  | `var(--studio-ink)`                                     |
| TypeScript           | `palette`, from `@shikanime-studio/design/palette`      |

## Rules

- Never write a color as a number in an app.
- Use orange once in a view for the main action, and otherwise only for what is
  on or chosen.
- Never fill a large part of a page with orange.
- Don't say something with color alone. Put a word beside it, as [the
  light](../components/status.md) does.

Tests hold each pair of colors to WCAG AA: a contrast of 4.5 for text and 3 for
lines that matter.
