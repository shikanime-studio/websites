# @shikanime-studio/devtools

The devtools of the libraries that every app uses. They are there in
development only: a build leaves them out.

`StudioRoot` and `StudioSurface` of [`foundation`](../foundation) show them, so
an app has nothing to do. `pnpm dev`, then press the palm tree at the right of
the page, or `Ctrl` + `~`.

| Library          | Where                                                              |
| ---------------- | ------------------------------------------------------------------ |
| TanStack Router  | the Router panel: routes, matches, loaders and what they returned  |
| TanStack Hotkeys | the Shortcuts panel: what is registered on this page, keys held    |
| TanStack Start   | `Shift` + `Alt` + `Ctrl` and a click opens a component in the editor |
| Effect           | the Effect extension of the editor, see below                      |
| Drizzle          | `pnpm db:studio` in an app with a database                         |
| React            | the [React Developer Tools](https://react.dev/learn/react-developer-tools) of the browser |
| Astro            | its own toolbar, in the sites                                      |

## Effect

The [Effect extension](https://github.com/Effect-TS/vscode-extension) shows each
call of the pages and of the server as a trace, with how long it took. Open its
panel, which listens on port 34437, then:

```sh
VITE_EFFECT_DEVTOOLS=true pnpm dev
```

It is off otherwise, as Effect would look for the extension every second.
`studioRpc` and `answerRpc` send the traces. Code that runs Effect elsewhere adds
`effectTracing`, from `@shikanime-studio/devtools/effect`, to its layers.

## Another library

Add its panel to `src/components/panels/Panels.tsx`, and its version to the
catalog. The devtools of Router and Hotkeys ask for the version of the library
they show, so update the two together.

A browser that a test drives shows no devtools, as they would lie over the page.
`apps/reiya/tests/e2e/devtools.spec.ts` checks both.
