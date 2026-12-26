# @shikanime-studio/design

The look of [shikanime.studio](https://shikanime.studio), as a theme for
[Astryx](https://github.com/facebook/astryx) and a few page parts, shared by
accounts, fade, hikari, reiya and transfert. The site itself (`www`) sets the
look: a test here fails when the theme's ground, orange or font drift from it.

## What is shared

| Layer  | File                  | Owns                                                                     |
| ------ | --------------------- | ------------------------------------------------------------------------ |
| Theme  | `src/theme/studio.ts` | Colours, type, corners and outlines, given to Astryx via `defineTheme`   |
| Styles | `src/styles.css`      | Layer order, Astryx, the built theme, Tailwind, page shell, header, foot |
| Header | `StudioHeader.tsx`    | The 64px band: brand → links → center → actions, plus a compact variant  |
| Footer | `StudioFooter.tsx`    | Mark, destination links, note                                            |
| Page   | `PageShell.tsx`       | The page column and its vertical rhythm                                  |
| Hero   | `StudioHero.tsx`      | The orange opening of a front page                                       |
| Logo   | `StudioMark.tsx`      | The studio's cubes on orange                                             |

## In an app

```css
@import "@shikanime-studio/design/styles.css";
```

```tsx
import { studioTheme } from "@shikanime-studio/design/theme";

<html lang="en" data-astryx-theme="studio">
  …
</html>;
<Theme theme={studioTheme}>…</Theme>;
```

```tsx
<StudioHeader
  brand={{
    name: "Reiya",
    href: "/",
    mark: <img className="studio-brand__mark" src={logo} alt="" />,
  }}
  links={[
    { href: "/explore", label: "Explore", active: pathname === "/explore" },
  ]}
  actions={<SignInButton />}
  menu={<MobileMenu />}
  renderLink={({ href, children, ...rest }) => (
    <Link to={href} {...rest}>
      {children}
    </Link>
  )}
/>
```

`renderLink` is how a router participates: the package never imports
TanStack Router, so the same header works in a Docusaurus page, a
client-only editor or a server-rendered app.

## Rules

- Astryx's design system stays whole. The look goes in through `defineTheme`,
  never through CSS aimed at the inside of a component, and never through
  Astryx's private `--_*` variables.
- After a change to `src/theme/studio.ts`, run `pnpm build:theme`. The built
  files beside it are committed, and `pnpm check` fails when they are stale.
- One look for every app. An app has no colours, corners or fonts of its own:
  it uses the theme's tokens, and keeps only its logo and its content.
- `bg-accent-bg` is the orange to fill with, `text-accent` the darker one to
  write with. The orange itself is too light for text.
- No Tailwind utility classes in this package. Tailwind does not scan
  `node_modules`, so the shared components use the CSS classes defined in
  `styles.css`; apps may still use utilities in their own files.
