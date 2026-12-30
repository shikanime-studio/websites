# @shikanime-studio/icons

Draws the icons of every app from its mark, which is in `src/marks.ts` of
[`design`](../design).

| File in `public`                               | Shows                           | For                         |
| ---------------------------------------------- | ------------------------------- | --------------------------- |
| `icon.svg`                                     | the mark alone                  | the tab of a browser        |
| `favicon.ico`                                  | the same, at 16, 32 and 48px    | what reads no SVG there     |
| `icon-192.png`, `icon-512.png`                 | the mark on the dark canvas     | a home screen               |
| `icon-maskable-512.png`                        | the same                        | Android, which cuts a shape |
| `share.png`                                    | the mark, and the name of the app | links that people share    |
| `apple-touch-icon.png`                         | the same, at 180px              | iPhone and iPad             |

After a change to a mark, or for a new app in `src/icons.ts` and
`src/sharing.ts`:

```sh
pnpm draw
```

Commit what it writes. `pnpm test` fails when an icon is not the mark any more,
or when Android would cut into a mark.

Hakurei has a `share.png` of its own, with a picture of the game.

`shikanime.studio` keeps the icons of the studio itself, and only its `share.png`
is drawn here.

It is a package of its own because of `sharp`: next to TanStack Start, it would
make pnpm install a second copy of Start's plugin.
