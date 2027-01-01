# Fade

The photo editor. It draws photos with WebGPU, or else WebGL, in a web worker,
and keeps edits on the device. It is the largest app: search before you write.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/fade db:migrate:local
pnpm -C apps/fade dev        # http://localhost:3000
pnpm -C apps/fade check
pnpm -C apps/fade lint
pnpm -C apps/fade test
pnpm -C apps/fade test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a tool in a panel | `src/components/library/LibraryTool.tsx`, and its line in `src/lib/workspace/own-tools.tsx` |
| an effect with sliders | `packages/images/src/engine/plugins/grain.ts` and its test |
| a rule about edits | `src/lib/edits/marks.ts` and `src/lib/edits/marks.spec.ts` |
| a keyboard shortcut | `src/hooks/shortcuts/useShortcut.ts` |
| a service in a web worker | `src/lib/shoot/shoot-judge.ts`, and the skill `write-code` |
| the words for a failure | `src/lib/failures.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/lib/edits` | edits, steps and versions |
| `src/lib/projects` | projects, and the photos in them |
| `src/lib/plugins` | the parts that can be switched off |
| `src/lib/export` | export formats, and where files go |
| `src/lib/library` | the list of photos |
| `src/components/workspace` | panels, tabs and the bars around the photo |
| `src/workers` | what runs beside the page |
| `packages/images` | reading and drawing photos |
| `src/i18n/messages.ts` | the words |

The whole list is "Files" in
`apps/docs/docs/products/fade/source-map.md`.

## Careful

- Read "Common changes" in `apps/docs/docs/products/fade/develop.md` before you
  add an effect, a tool, a format, a drive or a setting. It lists every file to
  touch.
- Change edits only with a command in `src/lib/edits/edit-commands.ts`, never
  directly. After a change there, run
  `pnpm -C apps/fade test assistant-edits -u`.
- Nothing slow may run while a slider moves.
- Save steps and versions with their English names. `src/i18n/edit-words.ts`
  translates them on the screen.
- The `id` of a plugin, a slider, a drive or a preset is saved in people's
  edits. Never change one.
- Draw with TypeGPU only. WebGPU comes first, and WebGL stands in for it in
  `packages/images/src/engine/gl`. What a browser can't do is greyed.
- Wrap the `kvs` atoms of Effect in `keepAlive`.
- All browser tests take very long. Run the file for your change:
  `pnpm -C apps/fade test:e2e tests/e2e/crop.spec.ts --project=chromium`.
