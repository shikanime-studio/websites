---
name: add-component
description:
  Use to add or change a React component, a hook or a style in an app or in
  packages/design.
---

# Add a component

1. Look for it first. Astryx has the basic parts (`@astryxdesign/core/Button`),
   `packages/design` the parts that apps share (`Studio…`). List them with
   `ls packages/design/src/components/*`. Use what is there.
2. Create `src/components/<subject>/<Name>.tsx`. Never put a file directly in
   `src/components`.
3. Export one component from it. Helpers stay in the file, not exported.
4. Put the words in `src/i18n/messages.ts`, in `en`, `fr` and `ja`, and read
   them with `useWords`.
5. Style it: a prop of Astryx first, then `stylex.create()` with `xstyle`, then
   Tailwind on your own `div`. Never `className` on an Astryx component.
6. Move logic to a hook, `src/hooks/use<Name>.ts`.
7. If it can show several states, or sometimes nothing, add `<Name>.spec.tsx`
   beside it, with a test for each.
8. Look at it 320 pixels wide first, then on a computer.

```tsx
import { Text } from "@astryxdesign/core/Text";
import { useWords } from "../../i18n/messages";

/** Says that there is nothing to show yet. */
export function NoLinks() {
  const t = useWords();
  return (
    <div className="flex flex-col gap-3">
      <Text color="secondary" size="sm">
        {t("own.none")}
      </Text>
    </div>
  );
}
```

Copy a whole one: `apps/links/src/components/own-page/RemoveLink.tsx` asks
before it changes something, `OwnLinks.tsx` beside it is a list.

| You need                     | Use                                               |
| ---------------------------- | ------------------------------------------------- |
| a text                       | `Text` or `Heading` of Astryx, not a `<p>` with classes |
| a button with only an icon   | `StudioIconButton`, with a `label`                |
| a button that waits for something | `StudioActionButton`, or `isLoading` if it goes once done |
| something that can't be used | name what it needs, with `Needing` of the app: `connection`, `signIn`, … In a row or a menu, `useOnlineOnly` |
| a link out of the app        | `StudioLeavingLink`, `StudioLeavingButton`        |
| a picture, or a face         | `StudioPicture`, `StudioAvatar`                   |
| something that is read first | `Loaded` for one atom, `Part` around what suspends |
| a question mark that leads to the guide | `StudioExplain`                                  |
| the frame of a page          | `PageShell`, `StudioPageHeader`, `StudioPath`     |
| a color, a gap, a radius     | a token of the theme, never a value of your own   |

`packages/design/README.md` explains each of them.

## Components

- **Small** — A component does one job. One that does more is split, and its
  parts have names that say what each is for
- **Private** — A file exports one component. The parts that only it uses stay
  in the file, not exported, until the file is long. Then they get a file beside
  it
- **Named states** — In components and hooks, states that exclude each other are
  one value with names, not several booleans: the skill `add-state`. Props of
  Astryx keep their names, such as `isDisabled`
- **Marked when it leaves** — A button or link that leaves the app is a
  `StudioLeavingButton` or `StudioLeavingLink`, or has `StudioLeaving` in it
- **A ring until it is there** — A picture with an address is a `StudioPicture`,
  a face a `StudioAvatar`, and one that the app draws has `StudioPictureLoading`
  in its place until then
- **Every press answers** — What takes time shows a ring in the button that was
  pressed, and only there. Then people see that it worked or why it didn't: "How
  an action went" in `packages/design/README.md`
- **Shared** — What a second app needs goes to `packages/design`, and gets an
  example and a page in the design system of the docs
  (`apps/docs/docs/design/contribute.md`). An app does not draw its own copy of
  what is there
- **Few branches** — A choice among more than two is a table or a `switch`, not
  conditions inside each other

## For everyone

Every app keeps to the European rules for accessibility: WCAG 2.2, level AA.
"Accessibility" in the design system of the docs
(`apps/docs/docs/design/foundations/accessibility.md`) says what that asks of a
part. `testOnPhones` checks the pages that it is given. `expectAccessible` and
`expectKeyboard` of `packages/config/src/accessible-page.ts` check a window or a
page behind a sign-in.

## What the linter refuses

The linter refuses a component outside of a folder, a second exported one, a
file of more than 150 lines, and a function with more than 12 ways through it.
