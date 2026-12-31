---
position: 1
---

# Color

There are nine colors, each with a value for light and one for dark. They're all
in `packages/design/src/theme/palette.ts`, the one place to change them.

```example
Colors
```

## Which color to use

| Color        | Variable                    | For                                              |
| ------------ | --------------------------- | ------------------------------------------------ |
| `canvas`     | `--color-background-body`   | the ground of a page                             |
| `surface`    | `--color-background-muted`  | a raised or pointed-at part                      |
| `ink`        | `--color-text-primary`      | text                                             |
| `muted`      | `--color-text-secondary`    | second-rank text and labels                      |
| `hairline`   | `--color-border`            | the lines of the frame                           |
| `outline`    | `--color-border-emphasized` | the edge of a field, which is seen without text  |
| `signal`     | `--color-accent`            | filling with orange                              |
| `on-signal`  | `--color-on-accent`         | writing on the orange                            |
| `signal-ink` | `--color-text-accent`       | writing in orange. It's darker on a light ground |

## In code

| Where                | Write                                                                      |
| -------------------- | -------------------------------------------------------------------------- |
| Tailwind, in an app  | `bg-body`, `bg-surface`, `text-primary`, `text-secondary`, `border-border` |
| Tailwind, for orange | `bg-accent-bg` to fill, `text-accent` to write                             |
| CSS                  | `var(--color-text-primary)`                                                |
| TypeScript           | `palette`, from `@shikanime-studio/design/palette`                         |

## Rules

- Never write a color as a number in an app.
- Use orange once in a view for the main action, and otherwise only for what is
  on or chosen.
- Never fill a large part of a page with orange.
- Don't say something with color alone. Put a word beside it, as [the
  light](../components/status.md) does.

Tests hold each pair of colors to WCAG AA: a contrast of 4.5 for text and 3 for
lines that matter.
