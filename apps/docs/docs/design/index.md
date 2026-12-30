---
sidebar_position: 1
sidebar_label: Overview
---

# Design system

Every app of the studio looks and works like one instrument panel: warm matte
greys, thin lines, and one orange that says what is on and what to press. This
section shows each part live, with its code and its options.

It is for whoever builds or changes an app. The parts are in
[`packages/design`](../../../../packages/design/README.md), on top of
[Astryx](https://github.com/facebook/astryx).

## Find what you need

| To                                          | Read                                                       |
| ------------------------------------------- | ---------------------------------------------------------- |
| choose a color, a size or a speed           | [Foundations](./foundations/index.md)                      |
| use a part that exists                      | [Components](./components/index.md)                        |
| know which Astryx component fits            | [Choose an Astryx component](./astryx.md)                  |
| place buttons, or show an empty or failed list | [Patterns](./patterns/index.md)                         |
| set up the look in a new app                | [The design package](../../../../packages/design/README.md)       |

## Principles

- **Orange is a signal.** It marks state, focus and the one main action of a
  view. It's never decoration.
- **Lines, not shadows.** Panels are square and share thin lines. Only menus and
  dialogs float.
- **Few keys.** A view shows what can be done now. The rest waits in a menu, or
  in a part that opens.
- **A phone comes first.** Every part fits a window of 320 pixels, and a finger.
- **Labels are true.** A number or a state on the page is a real one.
- **Astryx stays whole.** The look goes in through its theme, never through
  styles aimed at the inside of a component.

## Where a part comes from

1. **Astryx has it**: use it as it is. The theme gives it the studio's look.
2. **`packages/design` has it**: use that. Its parts are named `Studio…`.
3. **Neither does**: write it in your app. When a second app needs it, move it
   to `packages/design`, and [add it here](./contribute.md).

## Learn more

- [How the apps are built](../products/shared-parts.md)
- [Libraries](../products/libraries/index.md)
