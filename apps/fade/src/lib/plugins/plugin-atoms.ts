import type { RenderPlugin } from "@shikanime-studio/images";
import type { Atom, AtomContext } from "effect/reactivity/Atom";
import type { Answering } from "../ask/answering";
import type { AssistantTool } from "../assistant/assistant-tools";
import type { Drive } from "../drive/drives";
import type { Exporter } from "../export/exporters";
import type { Engine } from "../photos/engines";
import type { Viewer } from "../photos/viewer-atoms";
import type { SettingsSection } from "../settings-sections";
import type { Panel } from "../workspace/panel-atoms";
import type { Place } from "../workspace/places";
import type { Tool } from "../workspace/tools";
import { comparePanels } from "@shikanime-studio/design/tiles/panels";
import { compareStages } from "@shikanime-studio/images";
import { PeopleFinder } from "@shikanime-studio/people";
import { OpenList, Plugin, Runner } from "@shikanime-studio/plugins";
import { Context, Effect, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { keepAlive, make, withEquality } from "effect/reactivity/Atom";
import {
  AnsweringList,
  answeringPlugin,
  answeringSwitch,
  compareAnswering,
} from "../ask/answering";
import { ownAnswering } from "../ask/own-answering";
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
import { liveOnAtom } from "../live/live-modules";
import { livePanel } from "../live/live-panels";
import { PeoplePluginId } from "../people/people";
import {
  compareEngines,
  EngineList,
  enginePlugin,
  ownEnginesAtom,
} from "../photos/engines";
import {
  compareViewers,
  ownViewersAtom,
  switchOf,
  ViewerList,
  viewerPlugin,
} from "../photos/viewer-atoms";
import { sameItems } from "../same-items";
import {
  compareSettingsSections,
  ownSettingsSectionsAtom,
  SettingsSectionList,
  settingsSectionPlugin,
} from "../settings-sections";
import { Doings, doings } from "../troubleshooting/doings";
import {
  isTroubleshootingAtom,
  troubleshootingPlugin,
} from "../troubleshooting/troubleshooting-plugin";
import {
  ownPanelsAtom,
  PanelList,
  panelPlugin,
} from "../workspace/panel-atoms";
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
import { pluginsOffAtom } from "./off-atoms";
import { plugins } from "./plugins";

/**
 * The plugins of Fade that are switched on. The runner starts and stops them,
 * and each adds to the lists of Fade what it brings. So far those are the photo
 * engine, the rendering modules, the places, the panels around the photo, the tools, what shows the
 * files, what they are exported as, the drives, what an assistant can ask for,
 * what answers in Ask and the sections of the settings, one plugin each, what
 * finds people for masks, and what notes how Fade is doing.
 */

/** What photos are drawn with. */
export class Effects extends Context.Service<
  Effects,
  OpenList.OpenList<RenderPlugin>
>()("fade/Effects") {}

type Finder = (typeof PeopleFinder.PeopleFinder)["Service"];

/** What finds people in photos. The first of them is asked. */
export class Finders extends Context.Service<
  Finders,
  OpenList.OpenList<{ readonly id: string; readonly finder: Finder }>
>()("fade/Finders") {}

/** Its worker starts with the first photo, and stops with the plugin. */
const peoplePlugin = Plugin.make({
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
const effectPlugin = (module: RenderPlugin): Plugin.Plugin =>
  Plugin.make({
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

const needed =
  (get: AtomContext) =>
  ({ isNeeded }: { readonly isNeeded?: Atom<boolean> }): boolean =>
    !isNeeded || get(isNeeded);

/** Without those that wait for something to show. */
const panelsOnAtom = make((get) => [
  ...get(ownPanelsAtom).filter(needed(get)),
  ...get(liveOnAtom).map(livePanel),
]).pipe(withEquality(sameItems));

/** None can be switched off: nothing else draws the photos. */
const enginePluginsAtom = keepAlive(
  make((get) => get(ownEnginesAtom).map(enginePlugin)),
);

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

const answeringPlugins = ownAnswering.map((answering) => ({
  answering,
  plugin: answeringPlugin(answering),
}));

/** What can answer in Ask, before the plugins of those run. */
const answeringOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return answeringPlugins.filter(
    ({ answering: { id } }) => !off.includes(answeringSwitch(id)),
  );
}).pipe(withEquality(sameItems));

/** Without those of a module that is off. */
const settingsSectionsOnAtom = make((get) =>
  get(ownSettingsSectionsAtom).filter(needed(get)),
).pipe(withEquality(sameItems));

const settingsSectionPluginsAtom = keepAlive(
  make((get) => get(settingsSectionsOnAtom).map(settingsSectionPlugin)),
);

/** The viewers of Fade that are on, as they are before their plugins run. */
const viewersOnAtom = make((get) => {
  const off = get(pluginsOffAtom);
  return get(viewerPluginsAtom).filter(
    ({ viewer }) => viewer.isAlwaysOn || !off.includes(switchOf(viewer)),
  );
}).pipe(withEquality(sameItems));

/** The plugins that should run. The panels are not switched off, only hidden. */
const wantedAtom = make((get): readonly Plugin.Plugin[] => [
  ...get(modulesOnAtom).map(({ plugin }) => plugin),
  ...(get(hasPeopleAtom) ? [peoplePlugin] : []),
  ...(get(isTroubleshootingAtom) ? [troubleshootingPlugin] : []),
  ...get(enginePluginsAtom),
  ...get(placePluginsAtom),
  ...get(panelPluginsAtom),
  ...get(toolPluginsAtom),
  ...get(viewersOnAtom).map(({ plugin }) => plugin),
  ...get(exportersOnAtom).map(({ plugin }) => plugin),
  ...drivePlugins,
  ...get(assistantToolPluginsAtom),
  ...get(answeringOnAtom).map(({ plugin }) => plugin),
  ...get(settingsSectionPluginsAtom),
]).pipe(withEquality(sameItems));

/** A list for each kind of thing that plugins add. */
const makeLists = Effect.all({
  effects: OpenList.make(compareModules),
  engines: OpenList.make<Engine>(compareEngines),
  panels: OpenList.make<Panel>(comparePanels),
  places: OpenList.make<Place>(comparePlaces),
  tools: OpenList.make<Tool>(compareTools),
  finders: OpenList.make<{ id: string; finder: Finder }>(),
  viewers: OpenList.make<Viewer>(compareViewers),
  drives: OpenList.make<Drive>(compareDrives),
  exporters: OpenList.make<Exporter>(compareExporters),
  assistantTools: OpenList.make<AssistantTool>(compareAssistantTools),
  answering: OpenList.make<Answering>(compareAnswering),
  settingsSections: OpenList.make<SettingsSection>(compareSettingsSections),
});
type Lists = Effect.Success<typeof makeLists>;

/** Where plugins find the lists to add to, and what Fade does. */
const contextOf = (lists: Lists) =>
  Context.make(Effects, lists.effects).pipe(
    Context.add(Doings, doings),
    Context.add(EngineList, lists.engines),
    Context.add(PanelList, lists.panels),
    Context.add(PlaceList, lists.places),
    Context.add(ToolList, lists.tools),
    Context.add(ViewerList, lists.viewers),
    Context.add(Finders, lists.finders),
    Context.add(DriveList, lists.drives),
    Context.add(ExporterList, lists.exporters),
    Context.add(AssistantToolList, lists.assistantTools),
    Context.add(AnsweringList, lists.answering),
    Context.add(SettingsSectionList, lists.settingsSections),
  );

const entriesOf = (lists: Lists) =>
  Effect.all({
    effects: lists.effects.entries,
    engines: lists.engines.entries,
    panels: lists.panels.entries,
    places: lists.places.entries,
    tools: lists.tools.entries,
    finders: lists.finders.entries,
    viewers: lists.viewers.entries,
    drives: lists.drives.entries,
    exporters: lists.exporters.entries,
    assistantTools: lists.assistantTools.entries,
    answering: lists.answering.entries,
    settingsSections: lists.settingsSections.entries,
  });

/** What the plugins that run have added, again after every switch. */
export const addedAtom = keepAlive(
  make((get) =>
    Effect.gen(function* () {
      const lists = yield* makeLists;
      const runner = yield* Runner.make(contextOf(lists));
      return get.stream(wantedAtom).pipe(
        Stream.mapEffect((wanted) =>
          Effect.gen(function* () {
            yield* runner.set(wanted);
            yield* runner.settled;
            return { wanted, ...(yield* entriesOf(lists)) };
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

/**
 * What draws the photos: the first of them, and there at once. Another one
 * ends this one's worker, so a switch of anything else must not change it.
 */
export const engineAtom = make((get): Engine => {
  const own = get(ownEnginesAtom);
  return (
    get(settledAtom)?.engines[0] ?? [...own].sort(compareEngines)[0] ?? own[0]
  );
});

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

/** What can answer in Ask, in the order to ask them. Also there at once. */
export const answeringAtom = make(
  (get): readonly Answering[] =>
    get(settledAtom)?.answering ??
    get(answeringOnAtom)
      .map(({ answering }) => answering)
      .sort(compareAnswering),
).pipe(withEquality(sameItems));

/** The sections of the settings page, also there at once. */
export const settingsSectionsAtom = make(
  (get): readonly SettingsSection[] =>
    get(settledAtom)?.settingsSections ??
    [...get(settingsSectionsOnAtom)].sort(compareSettingsSections),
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
