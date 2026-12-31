---
position: 4
---

# Motion

Motion is short, and says what changed. There are two speeds.

```example
Motion
```

| Variable                | For                       | Value   |
| ----------------------- | ------------------------- | ------- |
| `--duration-fast`       | what changes in its place | `125ms` |
| `--duration-medium-min` | what comes in             | `225ms` |
| `--ease-standard`       | the curve of both         |         |

In an app, Tailwind's `transition-*` has the first speed by itself. What comes
in takes `animate-fade-in`, and what rises from the foot of a phone takes
`animate-sheet-in`.

## Rules

- Never add a `duration-*` with a number.
- Only blink what is running right now, and only twice.
- What moves by itself rests within five seconds, unless it says that one has to
  wait. See [Accessibility](./accessibility.md).
- Everything stops for people who ask their device for less motion. The
  variables do it, so use them.
