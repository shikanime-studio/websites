---
sidebar_position: 4
---

# Choose an Astryx component

Astryx has the parts that every interface needs, and the studio's theme gives
them its look. Use them as they are, and look here for which one fits.

| To                                     | Use                                         |
| -------------------------------------- | ------------------------------------------- |
| do something                           | `Button`, or `IconButton` for an icon alone |
| offer rare actions                     | `MoreMenu`, or `DropdownMenu`               |
| turn something on or off               | `Switch`                                    |
| choose one of two to four              | `SegmentedControl`                          |
| choose one of many                     | `Selector`, or `Typeahead` to search        |
| choose several                         | `CheckboxList`                              |
| set an amount                          | `Slider`, or `NumberInput`                  |
| write                                  | `TextInput`, or `TextArea`                  |
| give a day or a time                   | `DateInput`, or `DateTimeInput`             |
| give files                             | `FileInput`                                 |
| ask before something is lost           | `AlertDialog`                               |
| show something over the page           | `Dialog`, or `BottomSheet` on a phone. See [Dialogs](./patterns/dialogs.md) |
| tell that something happened           | `useToast`                                  |
| tell something that stays              | `Banner`                                    |
| say that there is nothing              | `EmptyState`                                |
| show the shape of what is coming       | `Skeleton`                                  |
| show a person                          | `Avatar`                                    |

Import each from its own path, such as `@astryxdesign/core/Button`.

## Change how one looks

1. Look for an option first: `width`, `size`, `maxLines`.
2. If none does it, give the component an `xstyle` made with StyleX.
3. To move it, wrap it in an element of your own with Tailwind classes.

Never put a `className` on an Astryx component, and never aim CSS at its inside.
If all apps need the change, make it in the theme,
`packages/design/src/theme/studio.ts`.

## See them all

Run `pnpm exec astryx --help` in `packages/design`. The program that comes with
Astryx lists its components and their options.
