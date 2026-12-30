# @shikanime-studio/plugins

Runs an app as a set of plugins that can be switched on and off while it is
open. It takes its ideas from [Cordis](https://github.com/cordiverse/cordis) and
builds them on Effect. In Fade each effect and color tool is one of these plugins
(`apps/fade/src/lib/plugins/plugin-atoms.ts`), and the rest is to follow.

```ts
class Panels extends Context.Service<Panels, OpenList.OpenList<Panel>>()(
  "fade/Panels",
) {}

const scopes = Plugin.make({
  id: "fade.scopes",
  needs: [Panels, Histogram],
  start: Effect.gen(function* () {
    const panels = yield* Panels;
    yield* panels.add({ id: "scopes", label: "Scopes", view: ScopesPanel });
  }),
});

const program = Effect.gen(function* () {
  const panels = yield* OpenList.make.OpenList<Panel>();
  const runner = yield* Runner.make(Context.make(Panels, panels));
  yield* runner.switchOn(scopes); // waits for a plugin that provides Histogram
  yield* runner.switchOn(histogram); // both run
  yield* runner.switchOff("fade.histogram"); // scopes stops first, then waits
});
```

There is no code to take the panel away. What a plugin adds or acquires is tied
to its scope, and goes when it stops.

## What holds everywhere

- A plugin runs only while everything in `needs` is there, and those that depend
  on it stop before it does.
- Starting and then stopping a plugin leaves nothing behind. Neither does a
  start that fails.
- What runs in the end depends on which plugins are switched on, never on the
  order in which that happened.
- A plugin that fails, or never finishes starting, does not hold up the others.

`runner.spec.ts` checks the first three against a model, over generated plugins
and commands.

## States

`runner.states` says what each plugin that is switched on is doing, as data that
an interface or an assistant can read:

| State      | Meaning                                                             |
| ---------- | ------------------------------------------------------------------- |
| `Waiting`  | the services in `missing` are not there                             |
| `Blocked`  | `by` provides the same `service`: another plugin, or the app itself |
| `Starting` | its `start` has not finished                                        |
| `Running`  | everything it adds is in place                                      |
| `Failed`   | `cause` says why; `restart`, or a change in what it needs, retries  |

## Two of the same

- **Two plugins provide one service**: the one whose id comes first does, and
  the other is blocked. To replace a plugin, switch it off.
- **Two plugins add an entry with one id**: the list shows the one of the plugin
  whose id comes first, and the other if that one stops.
- **One plugin adds an id twice**: it fails with `OpenList.DuplicateEntry`.

## Limits

- This is no wall against hostile code. A plugin runs in the page, with all that
  the page can reach. Other people's plugins need the sealed worker that is
  planned for Fade.
- The runner sees only failures in `start`. A scoped fiber that fails later has
  to handle that itself.
- A clean-up must not call the runner and wait for it: the runner is waiting for
  the clean-up.
