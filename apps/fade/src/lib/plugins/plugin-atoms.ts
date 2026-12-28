import type { RenderPlugin } from "@shikanime-studio/images";
import type { OpenList, Plugin } from "@shikanime-studio/plugins";
import type { AssistantTool } from "../assistant/assistant-tools";
import type { Drive } from "../drive/drives";
import type { Exporter } from "../export/exporters";
import type { Viewer } from "../photos/viewer-atoms";
import type { SettingsSection } from "../settings-sections";
import type { Panel } from "../workspace/panel-atoms";
import type { Place } from "../workspace/places";
import type { Tool } from "../workspace/tools";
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
  assistantSwitch,
  AssistantToolList,
  assistantToolPlugin,
  compareAssistantTools,
  ownAssistantToolsAtom,
} from "../assistant/assistant-tools";
import {
  compareDrives,
  DriveList,
  drivePlugin,
  ownDrives,
} from "../drive/drives";
import {
  addedEffectsAtom,
  addedPluginsAtom,
} from "../effects/own-effect-atoms";
import {
  compareExporters,
  ExporterList,
  exporterPlugin,
  exporterSwitch,
  ownExporters,
} from "../export/exporters";
import { PeoplePluginId } from "../people/people";
import {
  compareViewers,
  ownViewersAtom,
  switchOf,
  ViewerList,
  viewerPlugin,
} from "../photos/viewer-atoms";
import { sameItems } from "../same-items";
import { settingsAtom } from "../settings";
import {
  compareSettingsSections,
  ownSettingsSectionsAtom,
  SettingsSectionList,
  settingsSectionPlugin,
} from "../settings-sections";
import {
  ownPanelsAtom,
  PanelList,
  panelPlugin,
} from "../workspace/panel-atoms";
import { comparePanels } from "../workspace/panels";
import {
  comparePlaces,
  ownPlacesAtom,
  PlaceList,
  placePlugin,
} from "../workspace/places";
import {
  compareTools,
  ownToolsAtom,
  ToolList,
  toolPlugin,
} from "../workspace/tools";
import { plugins } from "./plugins";

/**
 * The plugins of Fade that are switched on. The runner starts and stops them,
 * and each adds to the lists of Fade what it brings. So far those are the
 * rendering modules, the places, the panels around the photo, the tools, what shows the
 * files, what they are exported as, the drives, what an assistant can ask for
 * and the sections of the settings, one plugin each, and what finds people for
 * masks.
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

const withPlugin = (module: RenderPlugin) => ({
  module,
  plugin: effectPlugin(module),
});
const ownModules = plugins.map(withPlugin);

const orderOf = (module: RenderPlugin): number => {
  const place = plugins.indexOf(module);
  return place < 0 ? plugins.length : place;
};

/**
 * By their stages, and within one in the order that Fade lists them, before
 * those that people added.
 */
const compareModules = (a: RenderPlugin, b: RenderPlugin): number =>
  compareStages(a, b) ||
  orderOf(a) - orderOf(b) ||
  (a.id < b.id ? -1 : Number(a.id > b.id));

/** What the settings call those that are switched off. */
export const pluginsOffAtom = make(
  (get) => get(settingsAtom).pluginsOff ?? [],
).pipe(withEquality(sameItems));

/** Whether Fade is to find people, for masks of them. */
export const hasPeopleAtom = make(
  (get) => !get(pluginsOffAtom).includes(PeoplePluginId),
);

/** Each module with its plugin, of Fade and of who uses it. */
const modulesAtom = keepAlive(
  make((get) => [...ownModules, ...get(addedPluginsAtom).map(withPlugin)]),
);

/** Those that are on, as they are before their plugins run. */
const modulesOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(modulesAtom).filter(({ module }) => !off.includes(module.id));
}).pipe(withEquality(sameItems));

/** Without those that wait for something to show. */
const panelsOnAtom = make((get) =>
  get(ownPanelsAtom).filter(({ isNeeded }) => !isNeeded || get(isNeeded)),
).pipe(withEquality(sameItems));

const panelPluginsAtom = keepAlive(
  make((get) => get(panelsOnAtom).map(panelPlugin)),
);

/** None can be switched off: tools and photos are nowhere else. */
const placePluginsAtom = keepAlive(
  make((get) => get(ownPlacesAtom).map(placePlugin)),
);

const exporterPlugins = ownExporters.map((exporter) => ({
  exporter,
  plugin: exporterPlugin(exporter),
}));

/** What photos can be exported as, before the plugins of those run. */
const exportersOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return exporterPlugins.filter(
    ({ exporter }) =>
      exporter.isAlwaysOn || !off.includes(exporterSwitch(exporter)),
  );
}).pipe(withEquality(sameItems));

const drivePlugins = ownDrives.map(drivePlugin);

const viewerPluginsAtom = keepAlive(
  make((get) =>
    get(ownViewersAtom).map((viewer) => ({
      viewer,
      plugin: viewerPlugin(viewer),
    })),
  ),
);

/** Without those of a rendering module that is off. */
const toolsOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(ownToolsAtom).filter(
    ({ module }) => module === undefined || !off.includes(module),
  );
}).pipe(withEquality(sameItems));

const toolPluginsAtom = keepAlive(
  make((get) => get(toolsOnAtom).map(toolPlugin)),
);

const assistantToolsOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(ownAssistantToolsAtom).filter(
    (tool) => tool.isAlwaysOn || !off.includes(assistantSwitch(tool)),
  );
}).pipe(withEquality(sameItems));

const assistantToolPluginsAtom = keepAlive(
  make((get) => get(assistantToolsOnAtom).map(assistantToolPlugin)),
);

/** None can be switched off, or nothing would lead back to the switches. */
const settingsSectionPluginsAtom = keepAlive(
  make((get) => get(ownSettingsSectionsAtom).map(settingsSectionPlugin)),
);

/** The viewers of Fade that are on, as they are before their plugins run. */
const viewersOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(viewerPluginsAtom).filter(
    ({ viewer }) => viewer.isAlwaysOn || !off.includes(switchOf(viewer)),
  );
}).pipe(withEquality(sameItems));

/** The plugins that should run. The panels are not switched off, only hidden. */
const wantedAtom = make((get): readonly Plugin[] => [
  ...get(modulesOnAtom).map(({ plugin }) => plugin),
  ...(get(hasPeopleAtom) ? [peoplePlugin] : []),
  ...get(placePluginsAtom),
  ...get(panelPluginsAtom),
  ...get(toolPluginsAtom),
  ...get(viewersOnAtom).map(({ plugin }) => plugin),
  ...get(exportersOnAtom).map(({ plugin }) => plugin),
  ...drivePlugins,
  ...get(assistantToolPluginsAtom),
  ...get(settingsSectionPluginsAtom),
]).pipe(withEquality(sameItems));

/** What the plugins that run have added, again after every switch. */
export const addedAtom = keepAlive(
  make((get) =>
    Effect.gen(function* () {
      const effects = yield* makeOpenList(compareModules);
      const panels = yield* makeOpenList<Panel>(comparePanels);
      const places = yield* makeOpenList<Place>(comparePlaces);
      const tools = yield* makeOpenList<Tool>(compareTools);
      const finders = yield* makeOpenList<{ id: string; finder: Finder }>();
      const viewers = yield* makeOpenList<Viewer>(compareViewers);
      const drives = yield* makeOpenList<Drive>(compareDrives);
      const exporters = yield* makeOpenList<Exporter>(compareExporters);
      const assistantTools = yield* makeOpenList<AssistantTool>(
        compareAssistantTools,
      );
      const settingsSections = yield* makeOpenList<SettingsSection>(
        compareSettingsSections,
      );
      const runner = yield* makeRunner(
        Context.make(Effects, effects).pipe(
          Context.add(PanelList, panels),
          Context.add(PlaceList, places),
          Context.add(ToolList, tools),
          Context.add(ViewerList, viewers),
          Context.add(Finders, finders),
          Context.add(DriveList, drives),
          Context.add(ExporterList, exporters),
          Context.add(AssistantToolList, assistantTools),
          Context.add(SettingsSectionList, settingsSections),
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
              places: yield* places.entries,
              tools: yield* tools.entries,
              finders: yield* finders.entries,
              viewers: yield* viewers.entries,
              drives: yield* drives.entries,
              exporters: yield* exporters.entries,
              assistantTools: yield* assistantTools.entries,
              settingsSections: yield* settingsSections.entries,
            };
          }),
        ),
      );
    }).pipe(Stream.unwrap),
  ),
);

/** What finds people, unless that is switched off. */
export const peopleFinderAtom = make((get): Finder | null => {
  if (!get(hasPeopleAtom)) return null;
  const added = AsyncResult.getOrElse(get(addedAtom), () => null);
  return added?.finders[0]?.finder ?? null;
});

/** What was added, or null while plugins still start or stop. */
const settledAtom = make((get) => {
  const added = AsyncResult.getOrElse(get(addedAtom), () => null);
  return added?.wanted === get(wantedAtom) ? added : null;
});

/**
 * The rendering modules that are on, in the order they run. A switch, and a
 * change of one that someone writes, count at once.
 */
export const pluginsAtom = make(
  (get): readonly RenderPlugin[] =>
    get(settledAtom)?.effects ??
    get(modulesOnAtom)
      .map(({ module }) => module)
      .sort(compareModules),
).pipe(withEquality(sameItems));

/** The panels there are. New ones are there at once, and not a frame later. */
export const panelsAtom = make(
  (get): readonly Panel[] => get(settledAtom)?.panels ?? get(panelsOnAtom),
).pipe(withEquality(sameItems));

/** The places there are to be in, also there at once. */
export const placesAtom = make(
  (get): readonly Place[] =>
    get(settledAtom)?.places ?? [...get(ownPlacesAtom)].sort(comparePlaces),
).pipe(withEquality(sameItems));

/** The tools there are, without those of the modules. Also there at once. */
export const toolsAtom = make(
  (get): readonly Tool[] =>
    get(settledAtom)?.tools ?? [...get(toolsOnAtom)].sort(compareTools),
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

/** What photos can be exported as, also there at once. */
export const exportersAtom = make(
  (get): readonly Exporter[] =>
    get(settledAtom)?.exporters ??
    get(exportersOnAtom)
      .map(({ exporter }) => exporter)
      .sort(compareExporters),
).pipe(withEquality(sameItems));

/** What an assistant can ask for. One that was switched off is gone at once. */
export const assistantToolsAtom = make(
  (get): readonly AssistantTool[] =>
    get(settledAtom)?.assistantTools ??
    [...get(assistantToolsOnAtom)].sort(compareAssistantTools),
).pipe(withEquality(sameItems));

/** The sections of the settings page, also there at once. */
export const settingsSectionsAtom = make(
  (get): readonly SettingsSection[] =>
    get(settledAtom)?.settingsSections ??
    [...get(ownSettingsSectionsAtom)].sort(compareSettingsSections),
).pipe(withEquality(sameItems));

export const pluginIdsAtom = make((get) =>
  get(pluginsAtom).map(({ id }) => id),
).pipe(withEquality(sameItems));

/** Of the effects that people added, those that are on. */
const addedOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(addedEffectsAtom).filter(
    ({ declaration }) => !off.includes(declaration.id),
  );
}).pipe(withEquality(sameItems));

/** What the image engine draws every photo with. */
export const drawnWithAtom = make((get) => ({
  plugins: get(pluginIdsAtom),
  added: get(addedOnAtom),
}));
