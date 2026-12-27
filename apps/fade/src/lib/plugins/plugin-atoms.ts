import type { RenderPlugin } from "@shikanime-studio/images";
import type { OpenList, Plugin } from "@shikanime-studio/plugins";
import type { Drive } from "../drive/drives";
import type { Viewer } from "../photos/viewer-atoms";
import type { Panel } from "../workspace/panel-atoms";
import { compareStages } from "@shikanime-studio/images";
import { PeopleFinder } from "@shikanime-studio/people";
import {
  definePlugin,
  makeOpenList,
  makeRunner,
} from "@shikanime-studio/plugins";
import { Context, Effect, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { keepAlive, make, withEquality } from "effect/reactivity/Atom";
import {
  compareDrives,
  DriveList,
  drivePlugin,
  ownDrives,
} from "../drive/drives";
import { PeoplePluginId } from "../people/people";
import {
  compareViewers,
  ownViewersAtom,
  switchOf,
  ViewerList,
  viewerPlugin,
} from "../photos/viewer-atoms";
import { settingsAtom } from "../settings";
import {
  ownPanelsAtom,
  PanelList,
  panelPlugin,
} from "../workspace/panel-atoms";
import { comparePanels } from "../workspace/panels";
import { plugins } from "./plugins";

/**
 * The plugins of Fade that are switched on. The runner starts and stops them,
 * and each adds to the lists of Fade what it brings. So far those are the
 * rendering modules, the panels around the photo, what shows the files and the
 * drives, one plugin each, and what finds people for masks.
 */

/** What photos are drawn with. */
export class Effects extends Context.Service<Effects, OpenList<RenderPlugin>>()(
  "fade/Effects",
) {}

type Finder = (typeof PeopleFinder)["Service"];

/** What finds people in photos. The first of them is asked. */
export class Finders extends Context.Service<
  Finders,
  OpenList<{ readonly id: string; readonly finder: Finder }>
>()("fade/Finders") {}

/** Its worker starts with the first photo, and stops with the plugin. */
const peoplePlugin = definePlugin({
  id: `fade.${PeoplePluginId}`,
  needs: [Finders],
  start: Effect.gen(function* () {
    const finders = yield* Finders;
    const finder = yield* PeopleFinder.make(
      () =>
        new Worker(new URL("../../workers/people.worker.ts", import.meta.url), {
          type: "module",
        }),
    );
    yield* finders.add({ id: PeoplePluginId, finder });
  }),
});

/** Its settings, and the edits, know it by the id of the module. */
const effectPlugin = (module: RenderPlugin): Plugin =>
  definePlugin({
    id: `fade.${module.id}`,
    needs: [Effects],
    start: Effect.gen(function* () {
      const effects = yield* Effects;
      yield* effects.add(module);
    }),
  });

const ownPlugins = [
  ...plugins.map((module) => ({
    id: module.id,
    plugin: effectPlugin(module),
  })),
  { id: PeoplePluginId, plugin: peoplePlugin },
];

/** By their stages, and within one in the order that Fade lists them. */
const compareModules = (a: RenderPlugin, b: RenderPlugin): number =>
  compareStages(a, b) || plugins.indexOf(a) - plugins.indexOf(b);

/** Whether two lists hold the same things, and not only things that are alike. */
function sameItems(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return a === b;
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

/** What the settings call those that are switched off. */
export const pluginsOffAtom = make(
  (get) => get(settingsAtom).pluginsOff ?? [],
).pipe(withEquality(sameItems));

const panelPluginsAtom = keepAlive(
  make((get) => get(ownPanelsAtom).map(panelPlugin)),
);

const drivePlugins = ownDrives.map(drivePlugin);

const viewerPluginsAtom = keepAlive(
  make((get) =>
    get(ownViewersAtom).map((viewer) => ({
      viewer,
      plugin: viewerPlugin(viewer),
    })),
  ),
);

/** The viewers of Fade that are on, as they are before their plugins run. */
const viewersOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(viewerPluginsAtom).filter(
    ({ viewer }) => viewer.isAlwaysOn || !off.includes(switchOf(viewer)),
  );
}).pipe(withEquality(sameItems));

/** The plugins that should run. The panels are not switched off, only hidden. */
const wantedAtom = make((get): readonly Plugin[] => {
  const off = get(pluginsOffAtom);
  return [
    ...ownPlugins
      .filter(({ id }) => !off.includes(id))
      .map(({ plugin }) => plugin),
    ...get(panelPluginsAtom),
    ...get(viewersOnAtom).map(({ plugin }) => plugin),
    ...drivePlugins,
  ];
}).pipe(withEquality(sameItems));

/** What the plugins that run have added, again after every switch. */
export const addedAtom = keepAlive(
  make((get) =>
    Effect.gen(function* () {
      const effects = yield* makeOpenList(compareModules);
      const panels = yield* makeOpenList<Panel>(comparePanels);
      const finders = yield* makeOpenList<{ id: string; finder: Finder }>();
      const viewers = yield* makeOpenList<Viewer>(compareViewers);
      const drives = yield* makeOpenList<Drive>(compareDrives);
      const runner = yield* makeRunner(
        Context.make(Effects, effects).pipe(
          Context.add(PanelList, panels),
          Context.add(ViewerList, viewers),
          Context.add(Finders, finders),
          Context.add(DriveList, drives),
        ),
      );
      return get.stream(wantedAtom).pipe(
        Stream.mapEffect((wanted) =>
          Effect.gen(function* () {
            yield* runner.set(wanted);
            yield* runner.settled;
            return {
              wanted,
              effects: yield* effects.entries,
              panels: yield* panels.entries,
              finders: yield* finders.entries,
              viewers: yield* viewers.entries,
              drives: yield* drives.entries,
            };
          }),
        ),
      );
    }).pipe(Stream.unwrap),
  ),
);

/** Whether Fade is to find people, for masks of them. */
export const hasPeopleAtom = make(
  (get) => !get(pluginsOffAtom).includes(PeoplePluginId),
);

/** What finds people, unless that is switched off. */
export const peopleFinderAtom = make((get): Finder | null => {
  if (!get(hasPeopleAtom)) return null;
  const added = AsyncResult.getOrElse(get(addedAtom), () => null);
  return added?.finders[0]?.finder ?? null;
});

/**
 * The rendering modules that are on, in the order they run. One that is
 * switched off is gone at once, and not only when its plugin has stopped.
 */
export const pluginsAtom = make((get): readonly RenderPlugin[] => {
  const off = get(pluginsOffAtom);
  // Before they have started, those that are going to.
  const added = AsyncResult.getOrElse(get(addedAtom), () => null);
  return (added?.effects ?? plugins).filter(({ id }) => !off.includes(id));
}).pipe(withEquality(sameItems));

/** What was added, or null while plugins still start or stop. */
const settledAtom = make((get) => {
  const added = AsyncResult.getOrElse(get(addedAtom), () => null);
  return added?.wanted === get(wantedAtom) ? added : null;
});

/** The panels there are. New ones are there at once, and not a frame later. */
export const panelsAtom = make(
  (get): readonly Panel[] => get(settledAtom)?.panels ?? get(ownPanelsAtom),
).pipe(withEquality(sameItems));

/** What files are shown with, the first that takes one. Also there at once. */
export const viewersAtom = make(
  (get): readonly Viewer[] =>
    get(settledAtom)?.viewers ??
    get(viewersOnAtom)
      .map(({ viewer }) => viewer)
      .sort(compareViewers),
).pipe(withEquality(sameItems));

/** The drives there are to connect to, also there at once. */
export const drivesAtom = make(
  (get): readonly Drive[] => get(settledAtom)?.drives ?? ownDrives,
).pipe(withEquality(sameItems));

export const pluginIdsAtom = make((get) =>
  get(pluginsAtom).map(({ id }) => id),
);
