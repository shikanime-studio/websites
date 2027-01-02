import type {
  ColorRange,
  Mask,
  ModuleSettings,
  PeoplePart,
} from "@shikanime-studio/images";
import type {
  Branch,
  Graph,
  Layer,
  PointNames,
  Split,
  Step,
} from "./edit-graph";
import {
  aiFill,
  backdrop,
  crop,
  everyColor,
  fabric,
  lens,
  makeup,
  paramValues,
  PhotoParts,
  presence,
  recolor,
  relight,
  skin,
  slidersOf,
  whiten,
  wig,
} from "@shikanime-studio/images";
import { Equal, Schema } from "effect";
import { findPlugin } from "../plugins/plugins";
import {
  FewestBranches,
  filterSteps,
  GraphSchema,
  insertAfter,
  isMasked,
  isSplit,
  layersIn,
  mapSteps,
  stepsIn,
} from "./edit-graph";
import { pointPlacedBy } from "./grading-points";
import {
  ExportMarkSchema,
  hasMarks,
  NoteSchema,
  PinSchema,
  TitleSchema,
} from "./marks";

/**
 * How a photo is edited, as data. Nothing here touches pixels, storage or
 * React.
 *
 * A photo has a graph of overlays, called its stack from when it could not
 * split. The first one covers the whole image and holds the global,
 * Lightroom-style settings; the others can be masked. Every version keeps a
 * whole stack and points at the one it came from, so any of them can be shown
 * or forked, and none is ever rewritten.
 */

/** Who made a version, when it was not the person at the screen. */
export const AuthorSchema = Schema.Struct({
  kind: Schema.Literal("assistant"),
  name: Schema.String,
});
export type Author = typeof AuthorSchema.Type;

const VersionSchema = Schema.Struct({
  id: Schema.String,
  parent: Schema.NullOr(Schema.String),
  label: Schema.String,
  createdAt: Schema.Finite,
  stack: GraphSchema,
  author: Schema.optionalKey(AuthorSchema),
});

const ForkSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  head: Schema.String,
});

export const PhotoEditsSchema = Schema.Struct({
  versions: Schema.Array(VersionSchema).check(Schema.isMinLength(1)),
  forks: Schema.Array(ForkSchema).check(Schema.isMinLength(1)),
  fork: Schema.String,
  /** The version the draft is of, when that is not the fork's newest. */
  shown: Schema.optionalKey(Schema.String),
  draft: GraphSchema,
  /** Which versions are pinned, or were. */
  pins: Schema.optionalKey(Schema.Array(PinSchema)),
  /** What is written on versions, or was. */
  notes: Schema.optionalKey(Schema.Array(NoteSchema)),
  /** What versions are called, or were. */
  titles: Schema.optionalKey(Schema.Array(TitleSchema)),
  /** Which versions were exported, and when they last were. */
  exports: Schema.optionalKey(Schema.Array(ExportMarkSchema)),
}).check(
  Schema.makeFilter(({ versions, forks, fork, shown, ...marks }) => {
    const { pins = [], notes = [], titles = [], exports = [] } = marks;
    const ids = new Set(versions.map(({ id }) => id));
    return (
      (forks.some(({ id }) => id === fork) &&
        forks.every(({ head }) => ids.has(head)) &&
        (shown === undefined || ids.has(shown)) &&
        [...pins, ...notes, ...titles, ...exports].every(({ version }) =>
          ids.has(version),
        ) &&
        versions.every(({ parent }) => parent === null || ids.has(parent))) ||
      "The history refers to something it does not contain"
    );
  }),
);

export type Version = typeof VersionSchema.Type;
export type PhotoEdits = typeof PhotoEditsSchema.Type;
export type SplitPatch = Partial<
  Pick<Split, "name" | "visible" | "opacity" | "blend">
>;
export type LayerPatch = Partial<
  Pick<Layer, "name" | "visible" | "opacity" | "mask">
> & {
  /** Without one, it is for every color. */
  readonly range?: ColorRange | null;
  /** The id of another picture to draw with, or none. */
  readonly picture?: string | null;
};

/** Where ids and times come from, so transitions stay predictable in tests. */
export interface Stamp {
  readonly id: () => string;
  readonly now: () => number;
}

export const systemStamp: Stamp = {
  id: () => crypto.randomUUID(),
  now: () => Date.now(),
};

/** The id of the global overlay, which every stack starts with. */
export const GlobalLayerId = "global";

export const globalLayer: Layer = {
  id: GlobalLayerId,
  name: "Global",
  visible: true,
  opacity: 1,
  mask: { kind: "all" },
  modules: {},
};

export function createEdits(stamp: Stamp): PhotoEdits {
  const original: Version = {
    id: stamp.id(),
    parent: null,
    label: "Original",
    createdAt: stamp.now(),
    stack: [globalLayer],
  };
  const main = { id: stamp.id(), name: "Main", head: original.id };
  return {
    versions: [original],
    forks: [main],
    fork: main.id,
    draft: original.stack,
  };
}

const find = <A extends { id: string }>(items: readonly A[], id: string): A => {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Nothing has the id ${id}`);
  return item;
};

export const currentFork = (edits: Pick<PhotoEdits, "fork" | "forks">) =>
  find(edits.forks, edits.fork);

/** The version that is on screen, and that the next one comes from. */
export const shownVersion = (edits: Omit<PhotoEdits, "draft">): Version =>
  find(edits.versions, edits.shown ?? currentFork(edits).head);

/** A fork's versions, newest first. The current one unless it says. */
export function history(
  edits: Omit<PhotoEdits, "draft">,
  fork = edits.fork,
): Version[] {
  const byId = new Map(edits.versions.map((version) => [version.id, version]));
  const result: Version[] = [];
  let version = byId.get(find(edits.forks, fork).head);
  while (version) {
    result.push(version);
    version = version.parent ? byId.get(version.parent) : undefined;
  }
  return result;
}

/** By value, and whatever the order the settings were made in. */
const same = (a: unknown, b: unknown): boolean => Equal.equals(a, b);

const title = (key: string): string => key[0]!.toUpperCase() + key.slice(1);

/** One thing that is not as it was, with the step it is in if not the photo. */
export type Change =
  | {
      readonly kind: "param";
      readonly in?: string;
      readonly module: string;
      readonly param: string;
      readonly value: number;
      /** What someone called it. */
      readonly name?: string;
    }
  | { readonly kind: "module"; readonly in?: string; readonly module: string }
  | {
      readonly kind:
        | "opacity"
        | "addBranch"
        | "removeBranch"
        | "mask"
        | "range"
        | "picture"
        | "heal"
        | "reshape";
      readonly in?: string;
    }
  | {
      readonly kind: "blend";
      readonly in?: string;
      readonly blend: Split["blend"];
    }
  | { readonly kind: "add" | "remove" | "show" | "hide"; readonly name: string }
  | { readonly kind: "rename"; readonly old: string; readonly name: string };

const when = (isChanged: boolean, change: Change): readonly Change[] =>
  isChanged ? [change] : [];

/** Each parameter that differs. */
function changedParams(
  before: ModuleSettings,
  after: ModuleSettings,
  names: PointNames = {},
) {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...ids].flatMap((module): readonly Change[] => {
    const plugin = findPlugin(module);
    // One that is gone has no names for its settings.
    if (!plugin) {
      return when(!same(before[module], after[module]), {
        ...{ kind: "module", module },
      });
    }
    const [old, now] = [before, after].map((m) => paramValues(plugin, m));
    const changed = Object.keys(plugin.params).filter(
      (param) => old![param] !== now![param],
    );
    // Its numbers are pulled at together, and say little on their own.
    if (plugin.kind === "frame") {
      return changed.length > 0 ? [{ kind: "module", module }] : [];
    }
    const slid = new Set(slidersOf(plugin).map(([param]) => param));
    return [
      // Nor do the places of points on a curve.
      ...when(
        changed.some((param) => !slid.has(param)),
        { kind: "module", module },
      ),
      ...changed
        .filter((param) => slid.has(param))
        .map((param) => {
          const name = names[module]?.[param];
          return {
            ...({ kind: "param", module, param } as const),
            ...{ value: now![param]!, ...(name !== undefined && { name }) },
          };
        }),
    ];
  });
}

/** What a point is called in English, unless someone called it something else. */
const nameOfPoint = (names: PointNames, module: string, param: string) =>
  names[module]?.[param] ?? findPlugin(module)?.params[param]?.label ?? param;

/** Each point that is called something else than before. */
function changedNames(before: PointNames, after: PointNames) {
  const named = [before, after].flatMap((names) =>
    Object.entries(names).flatMap(([module, own]) =>
      Object.keys(own).map((param) => [module, param] as const),
    ),
  );
  const changes = named.map(([module, param]) => ({
    kind: "rename" as const,
    old: nameOfPoint(before, module, param),
    name: nameOfPoint(after, module, param),
  }));
  const told = new Map(changes.map((one) => [`${one.old}\n${one.name}`, one]));
  return Array.from(told.values()).filter(({ old, name }) => old !== name);
}

/** Said with a change to an overlay, unless it is for the whole photo. */
interface Place {
  readonly in?: string;
}

/** Whether a picture covers a part of the photo there. */
export function isFilled({ modules }: Pick<Layer, "modules">): boolean {
  const { amount = 0 } = modules[aiFill.id] ?? {};
  return amount > 0;
}

/** Whether an overlay draws with a photo, which leaves no room for a fill. */
export const hasOtherPicture = (
  layer: Pick<Layer, "modules"> & { readonly picture?: string | undefined },
): boolean => layer.picture !== undefined && !isFilled(layer);

/** A new picture on the same place is another fill, and no other photo. */
function changesOfPicture(old: Layer, now: Layer, place: Place) {
  const isChanged = now.picture !== old.picture;
  if (!isFilled(old) && !isFilled(now)) {
    return when(isChanged, { kind: "picture", ...place });
  }
  const isSaid = !same(now.modules[aiFill.id], old.modules[aiFill.id]);
  return when(isChanged && !isSaid, {
    ...{ kind: "module", module: aiFill.id, ...place },
  });
}

/** What only an overlay has. */
const changesOfLayer = (old: Layer, now: Layer, place: Place) => [
  ...when(!same(now.mask, old.mask), { kind: "mask", ...place }),
  ...when(!same(now.range, old.range), { kind: "range", ...place }),
  ...changesOfPicture(old, now, place),
  ...when(!same(now.spots ?? [], old.spots ?? []), { kind: "heal" }),
  ...when(!same(now.reshape ?? [], old.reshape ?? []), { kind: "reshape" }),
];

/** What only a split has. */
const changesOfSplit = (old: Split, now: Split, place: Place) => {
  const more = now.branches.length - old.branches.length;
  return [
    ...when(now.blend !== old.blend, {
      ...{ kind: "blend", blend: now.blend, ...place },
    }),
    ...when(more > 0, { kind: "addBranch", ...place }),
    ...when(more < 0, { kind: "removeBranch", ...place }),
  ];
};

const isForPhoto = (step: Step): boolean => !isSplit(step) && !isMasked(step);

/** What a step brings that was added: what it does to the whole photo. */
function changesOfNew(step: Step): readonly Change[] {
  const { id, name } = step;
  const made = isForPhoto(step)
    ? changesOf({ ...globalLayer, id, name }, step)
    : [];
  return made.length > 0 ? made : [{ kind: "add", name }];
}

/** What changed in an overlay, or in a split itself. */
function changesOf(old: Step, now: Step): readonly Change[] {
  const place = isForPhoto(now) ? {} : { in: now.name };
  const { name } = now;
  const layers = isSplit(old) || isSplit(now) ? null : { old, now };
  const splits = isSplit(old) && isSplit(now) ? { old, now } : null;
  const settings = layers
    ? [
        ...changedParams(
          layers.old.modules,
          layers.now.modules,
          layers.now.names,
        ),
        ...changedNames(layers.old.names ?? {}, layers.now.names ?? {}),
      ]
    : [];
  return [
    ...settings.map((change) => ({ ...change, ...place })),
    ...when(now.visible !== old.visible, {
      ...{ kind: now.visible ? "show" : "hide", name },
    }),
    ...when(name !== old.name, { kind: "rename", old: old.name, name }),
    ...when(now.opacity !== old.opacity, { kind: "opacity", ...place }),
    ...(splits ? changesOfSplit(splits.old, splits.now, place) : []),
    ...(layers ? changesOfLayer(layers.old, layers.now, place) : []),
  ];
}

/** Where each step is: the ids, and which are within which. */
const outlineOf = (graph: Graph): unknown[] =>
  graph.map((step) =>
    isSplit(step)
      ? [step.id, step.branches.map(({ id, steps }) => [id, outlineOf(steps)])]
      : step.id,
  );

/** What changed from one stack to another, but for the order of the steps. */
export function changesBetween(before: Graph, after: Graph): readonly Change[] {
  const [old, now] = [stepsIn(before), stepsIn(after)];
  const lacks = (steps: readonly Step[]) => (step: Step) =>
    !steps.some(({ id }) => id === step.id);
  return [
    ...now.filter(lacks(old)).flatMap(changesOfNew),
    ...old
      .filter(lacks(now))
      .map(({ name }) => ({ kind: "remove", name }) as const),
    ...now.flatMap((step) => {
      const known = old.find(({ id }) => id === step.id);
      return known ? changesOf(known, step) : [];
    }),
  ];
}

/** What a new step does to its part of the photo. */
const settingsOfNew = (step: Step): readonly Change[] =>
  isSplit(step) || isForPhoto(step)
    ? []
    : changedParams({}, step.modules).map((change) => ({
        ...change,
        in: step.name,
      }));

/**
 * The same, with what new steps do. The name of a version only says that they
 * were added.
 */
export function everyChange(before: Graph, after: Graph): readonly Change[] {
  const known = new Set(stepsIn(before).map(({ id }) => id));
  return [
    ...changesBetween(before, after),
    ...stepsIn(after)
      .filter(({ id }) => !known.has(id))
      .flatMap(settingsOfNew),
  ];
}

/** Whether steps are elsewhere, or there are others. */
export const isMoved = (before: Graph, after: Graph): boolean =>
  !same(outlineOf(before), outlineOf(after));

/** Up to this many changes are named, and more are counted. */
export const MostNamed = 2;

type Kind = Change["kind"];
/** The change of a kind. Types follow it from its kind to its name. */
type ChangeOf<K extends Kind> = {
  readonly [P in K]: { readonly kind: P } & Change;
}[K];
type ChangeNames<A extends unknown[]> = {
  readonly [K in Kind]: (change: ChangeOf<K>, ...more: A) => string;
};

/** Says a change in words, given how to say each kind of change. */
export const nameWith =
  <A extends unknown[]>(names: ChangeNames<A>) =>
  <K extends Kind>(change: ChangeOf<K>, ...more: A): string =>
    names[change.kind](change, ...more);

const titleAndName = (change: { kind: Kind; name: string }) =>
  `${title(change.kind)} ${change.name}`;

/** "Exposure 0.20", which is how a change is saved in every language. */
const nameOf = nameWith({
  param: ({ module, param, value, name }) => {
    const { label = param } = findPlugin(module)?.params[param] ?? {};
    return `${name ?? label} ${value.toFixed(2)}`;
  },
  module: ({ module }) => findPlugin(module)?.label ?? module,
  blend: ({ blend }) => `Blend, ${blend}`,
  rename: ({ old, name }) => `Rename ${old} to ${name}`,
  add: titleAndName,
  remove: titleAndName,
  show: titleAndName,
  hide: titleAndName,
  addBranch: () => "Add branch",
  removeBranch: () => "Remove branch",
  range: () => "Color range",
  picture: () => "Photo",
  opacity: () => "Opacity",
  mask: () => "Mask",
  heal: () => "Heal",
  reshape: () => "Shape",
});

/**
 * Name a version after what changed in it. The name is saved, so it is in
 * English; `src/i18n/edit-words.ts` says it in the language of the reader.
 */
export function describeChange(before: Graph, after: Graph): string {
  const changes = changesBetween(before, after);
  if (changes.length > MostNamed) return `${changes.length} changes`;
  if (changes.length === 0) {
    return isMoved(before, after) ? "Move steps" : "No change";
  }
  return changes
    .map((change) => {
      const name = nameOf(change);
      return "in" in change ? `${change.in}: ${name}` : name;
    })
    .join(", ");
}

/**
 * The same edits, with a version of this fork on screen: the newest unless it
 * says. A draft that is no version yet is gone, so save it first.
 */
export function open(
  edits: PhotoEdits,
  fork: string,
  versionId?: string,
): PhotoEdits {
  const { shown: _, ...others } = edits;
  const { head } = find(edits.forks, fork);
  const id = versionId ?? head;
  return {
    ...others,
    ...(id !== head && { shown: id }),
    fork,
    draft: find(edits.versions, id).stack,
  };
}

const withFork = (edits: PhotoEdits, head: string, stamp: Stamp) => {
  const fork = { id: stamp.id(), name: `Fork ${edits.forks.length}`, head };
  return open({ ...edits, forks: [...edits.forks, fork] }, fork.id);
};

/**
 * Add a version after the one that is shown. If others follow that one, they
 * stay as they are, and this one starts a fork.
 */
function append(
  before: PhotoEdits,
  stack: Graph,
  label: string,
  stamp: Stamp,
  author?: Author,
): PhotoEdits {
  const edits =
    before.shown === undefined ? before : withFork(before, before.shown, stamp);
  const version: Version = {
    id: stamp.id(),
    parent: currentFork(edits).head,
    label,
    createdAt: stamp.now(),
    stack,
    ...(author && { author }),
  };
  return {
    ...edits,
    versions: [...edits.versions, version],
    forks: edits.forks.map((fork) =>
      fork.id === edits.fork ? { ...fork, head: version.id } : fork,
    ),
    draft: stack,
  };
}

/** Whether the draft is the version that is shown, and no later. */
export const isSaved = (edits: PhotoEdits): boolean =>
  same(shownVersion(edits).stack, edits.draft);

/** The same edits, without what is no version yet. */
export const withoutDraft = (edits: PhotoEdits): PhotoEdits =>
  isSaved(edits) ? edits : { ...edits, draft: shownVersion(edits).stack };

/** Turn the draft into a version; the same value back when nothing changed. */
export function commit(edits: PhotoEdits, stamp: Stamp): PhotoEdits {
  const { stack } = shownVersion(edits);
  if (same(stack, edits.draft)) return edits;
  return append(edits, edits.draft, describeChange(stack, edits.draft), stamp);
}

/**
 * Starts the fork of a draft that is of an older version, which is only on a
 * line of its own once it is a version otherwise.
 */
export const onOwnLine = (edits: PhotoEdits, stamp: Stamp): PhotoEdits =>
  edits.shown === undefined || isSaved(edits)
    ? edits
    : { ...withFork(edits, edits.shown, stamp), draft: edits.draft };

/** Turn the draft into a version whose id is known already. */
export function commitAs(
  edits: PhotoEdits,
  id: string,
  stamp: Stamp,
): PhotoEdits {
  // On its own line, only the version needs an id.
  return commit(onOwnLine(edits, stamp), { ...stamp, id: () => id });
}

/** Go on from another stack, as a version of its own. What was there is kept. */
export function replaceDraft(
  edits: PhotoEdits,
  stack: Graph,
  label: string,
  stamp: Stamp,
  author?: Author,
): PhotoEdits {
  if (same(stack, edits.draft)) return edits;
  return append(commit(edits, stamp), stack, label, stamp, author);
}

/** Show a version of any fork. The others stay, and none is added. */
export function showVersion(
  edits: PhotoEdits,
  versionId: string,
  stamp: Stamp,
): PhotoEdits {
  if (shownVersion(edits).id === versionId && isSaved(edits)) return edits;
  const saved = commit(edits, stamp);
  const leadsTo = (fork: string) =>
    history(saved, fork).some(({ id }) => id === versionId);
  // Every version is on the way to the newest one of some fork.
  const fork = [saved.fork, ...saved.forks.map(({ id }) => id)].find(leadsTo);
  return open(saved, fork ?? saved.fork, versionId);
}

/** Start a separate line of edits from a version, and switch to it. */
export function forkFrom(
  edits: PhotoEdits,
  versionId: string,
  stamp: Stamp,
): PhotoEdits {
  const saved = commit(edits, stamp);
  return withFork(saved, find(saved.versions, versionId).id, stamp);
}

export function switchFork(
  edits: PhotoEdits,
  forkId: string,
  stamp: Stamp,
): PhotoEdits {
  return open(commit(edits, stamp), forkId);
}

const updateStep = (
  edits: PhotoEdits,
  id: string,
  update: (step: Step) => Step,
): PhotoEdits => ({
  ...edits,
  draft: mapSteps(edits.draft, (step) =>
    step.id === id ? update(step) : step,
  ),
});

export const updateLayer = (
  edits: PhotoEdits,
  layerId: string,
  update: (layer: Layer) => Layer,
): PhotoEdits =>
  updateStep(edits, layerId, (step) => (isSplit(step) ? step : update(step)));

/** A default is not stored, so moving a slider back leaves no trace. */
export function withParam(
  modules: ModuleSettings,
  module: string,
  param: string,
  value: number,
): Layer["modules"] {
  const { [module]: current, ...others } = modules;
  const params: Record<string, number> = { ...current };
  delete params[param];
  if (value !== findPlugin(module)?.params[param]?.default) {
    params[param] = value;
  }
  return Object.keys(params).length > 0
    ? { ...others, [module]: params }
    : others;
}

/** These settings without the ones that are defaults anyway. */
const withoutDefaults = (settings: ModuleSettings): Layer["modules"] =>
  Object.entries(settings)
    .flatMap(([module, params]) =>
      Object.entries(params).map(
        ([param, value]) => [module, param, value] as const,
      ),
    )
    .reduce<Layer["modules"]>(
      (modules, setting) => withParam(modules, ...setting),
      {},
    );

/** Call a point something else, or with nothing what Fade calls it. */
export const namePoint = (
  edits: PhotoEdits,
  layerId: string,
  { module, param, name }: Record<"module" | "param" | "name", string>,
): PhotoEdits =>
  updateLayer(edits, layerId, ({ names = {}, ...layer }) => {
    const { [param]: _, ...others } = names[module] ?? {};
    const own = name === "" ? others : { ...others, [param]: name };
    const { [module]: __, ...rest } = names;
    const all = Object.keys(own).length > 0 ? { ...rest, [module]: own } : rest;
    return Object.keys(all).length > 0 ? { ...layer, names: all } : layer;
  });

/** A point that went away takes its name with it: the next one is another. */
function forgetPoint(
  edits: PhotoEdits,
  layerId: string,
  {
    module,
    param,
    value,
  }: {
    readonly module: string;
    readonly param: string;
    readonly value: number;
  },
): PhotoEdits {
  const plugin = value < 0 ? findPlugin(module) : undefined;
  const point = plugin && pointPlacedBy(plugin, param);
  return point
    ? namePoint(edits, layerId, { module, param: point.param, name: "" })
    : edits;
}

export const setParam = (
  edits: PhotoEdits,
  layerId: string,
  module: string,
  param: string,
  value: number,
): PhotoEdits =>
  forgetPoint(
    updateLayer(edits, layerId, (layer) => ({
      ...layer,
      modules: withParam(layer.modules, module, param, value),
    })),
    layerId,
    { module, param, value },
  );

/** Whether a module is made for one photo, as its crop and what fills it are. */
export const isForOne = (module: string): boolean => {
  const kind = findPlugin(module)?.kind;
  return kind === "frame" || kind === "patch";
};

/** Settings that can go on any photo. */
export const lookOf = (modules: ModuleSettings): ModuleSettings =>
  Object.fromEntries(Object.entries(modules).filter(([id]) => !isForOne(id)));

/** What a masked overlay can use: the whole photo was taken with one lens. */
const localLookOf = (modules: ModuleSettings): ModuleSettings =>
  Object.fromEntries(
    Object.entries(lookOf(modules)).filter(
      ([id]) => findPlugin(id)?.kind !== "lens",
    ),
  );

/** Give an overlay this look, in place of its own. What is of this photo stays. */
export const setModules = (
  edits: PhotoEdits,
  layerId: string,
  modules: ModuleSettings,
): PhotoEdits =>
  updateLayer(edits, layerId, (layer) => {
    const look = lookOf(layer.modules);
    const others = Object.entries(layer.modules).filter(
      ([id]) => !(id in look),
    );
    const given = layerId === GlobalLayerId ? lookOf : localLookOf;
    return {
      ...layer,
      modules: { ...given(modules), ...Object.fromEntries(others) },
    };
  });

export const patchLayer = (
  edits: PhotoEdits,
  layerId: string,
  patch: LayerPatch,
): PhotoEdits =>
  updateLayer(edits, layerId, ({ range: old, picture: had, ...layer }) => {
    const { mask = layer.mask, range = old, picture = had, ...rest } = patch;
    const patched = { ...layer, ...rest, ...(picture && { picture }) };
    // The global overlay is what makes the panel global: it covers everything.
    if (layerId === GlobalLayerId) return patched;
    return { ...patched, mask, ...(range && { range }) };
  });

/** Where a made picture lies on the photo, in fractions of it. */
export interface Filling {
  readonly picture: string;
  readonly area: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
}

/** The same overlay without what fills it. */
export function unfilled(layer: Layer): Layer {
  if (!isFilled(layer)) return layer;
  const { picture: _, ...others } = layer;
  const { [aiFill.id]: __, ...modules } = layer.modules;
  return { ...others, modules };
}

/** Cover what an overlay's mask shows with a picture made for that, or no more. */
export const fillLayer = (
  edits: PhotoEdits,
  layerId: string,
  filling: Filling | null,
): PhotoEdits =>
  updateLayer(edits, layerId, (filled) => {
    const layer = unfilled(filled);
    if (!filling) return layer;
    const { picture, area } = filling;
    const lies = { [aiFill.id]: { amount: 1, ...area } };
    const modules = { ...layer.modules, ...withoutDefaults(lies) };
    return { ...layer, picture, modules };
  });

/** Steps that retouch what a mask of people finds. */
export const RetouchKinds = [
  ...(["skin", "neck", "hands", "nails"] as const),
  ...(["undereyes", "eyes", "redeyes"] as const),
  ...(["teeth", "haircolor", "clothescolor"] as const),
  ...(["faceshape", "bodyshape"] as const),
] as const;

/** Those that lay a color on a face, in a menu of their own as well. */
export const MakeupKinds = [
  ...(["lips", "blush", "contour"] as const),
  ...(["eyeshadow", "eyeliner", "brows", "eyecolor"] as const),
] as const;

/** Those for what is behind people, in another. */
export const BackdropKinds = ["backdrop", "blur", "backdropcreases"] as const;

/** Those for a costume, in a menu of their own: one with all ends off the screen. */
export const CosplayKinds = [
  ...(["wigshine", "flyaways", "hairline", "creases", "relight"] as const),
] as const;

/** Those that a model makes, on a server. */
export const MadeKinds = ["aifill"] as const;

/** Those for a part of the photo that someone chooses. */
export const PlaceKinds = [
  "whole",
  "linear",
  "radial",
  "brush",
  "people",
  "range",
] as const;

export type PlaceKind = (typeof PlaceKinds)[number];

export const NewLayerKinds = [
  ...PlaceKinds,
  ...RetouchKinds,
  ...MakeupKinds,
  ...BackdropKinds,
  ...CosplayKinds,
  ...MadeKinds,
] as const;
export type NewLayerKind = (typeof NewLayerKinds)[number];

/** These parts of everyone. */
const everyones = (...parts: PeoplePart[]): Mask => ({
  ...{ kind: "people", person: null, inverted: false },
  parts,
});

const newMasks = {
  linear: {
    kind: "linear",
    angle: 0,
    position: 0.5,
    softness: 0.5,
    inverted: false,
  },
  radial: {
    kind: "radial",
    x: 0.5,
    y: 0.5,
    size: 0.35,
    softness: 0.5,
    inverted: false,
  },
  brush: { kind: "brush", strokes: [], inverted: false },
  aifill: { kind: "brush", strokes: [], inverted: false },
  // All of everyone.
  people: everyones(...PhotoParts.filter((part) => part !== "backdrop")),
  skin: everyones("face", "body"),
  eyes: everyones("eyes"),
  teeth: everyones("teeth"),
  undereyes: everyones("underEyes"),
  lips: everyones("lips"),
  blush: everyones("cheeks"),
  eyeshadow: everyones("lids"),
  brows: everyones("brows"),
  haircolor: everyones("hair"),
  clothescolor: everyones("clothes"),
  eyecolor: everyones("irises"),
  eyeliner: everyones("lashLine"),
  contour: everyones("hollows"),
  neck: everyones("neck"),
  hands: everyones("hands"),
  nails: everyones("nails"),
  // A pupil is in the iris.
  redeyes: everyones("irises"),
  creases: everyones("clothes"),
  backdropcreases: everyones("backdrop"),
  faceshape: everyones("face"),
  bodyshape: everyones("body", "clothes"),
  backdrop: everyones("backdrop"),
  blur: everyones("backdrop"),
  wigshine: everyones("hair"),
  // Strands are in front of the backdrop as often as they are found.
  flyaways: everyones("hair", "backdrop"),
  hairline: everyones("hairline"),
  relight: { kind: "all" },
  range: { kind: "all" },
  whole: { kind: "all" },
} satisfies Record<NewLayerKind, Mask>;

/** The kind of mask that a kind of step has. */
export const maskKindOf = (kind: NewLayerKind): Mask["kind"] =>
  newMasks[kind].kind;

/** The mask that a new step of this kind starts with. */
export const newMaskOf = (kind: NewLayerKind): Mask => newMasks[kind];

/** What a new step does from the start. Most do nothing yet. */
const newModules: Partial<Record<NewLayerKind, ModuleSettings>> = {
  skin: { [skin.id]: { smooth: 0.5, even: 0.3 } },
  eyes: {
    [whiten.id]: { whiten: 0.3, brighten: 0.4 },
    [presence.id]: { clarity: 0.3 },
  },
  teeth: { [whiten.id]: { whiten: 0.6, brighten: 0.3 } },
  undereyes: { [skin.id]: { smooth: 0.5, even: 0.6, lines: 0.6 } },
  neck: { [skin.id]: { smooth: 0.7, even: 0.4, lines: 1 } },
  hands: { [skin.id]: { smooth: 0.5, even: 0.5, lines: 0.6 } },
  nails: {
    [whiten.id]: { whiten: 0.3, brighten: 0.5 },
    [skin.id]: { smooth: 0.6 },
  },
  redeyes: { [whiten.id]: { redEyes: 1 } },
  creases: { [fabric.id]: { creases: 0.6, moire: 0.7 } },
  backdropcreases: { [fabric.id]: { creases: 0.8, size: 0.6 } },
  lips: { [makeup.id]: { amount: 0.5, hue: 0.98, richness: 0.6, depth: 0.3 } },
  blush: {
    [makeup.id]: { amount: 0.3, hue: 0.98, richness: 0.45, depth: 0.1 },
  },
  eyeshadow: {
    [makeup.id]: { amount: 0.4, hue: 0.06, richness: 0.45, depth: 0.5 },
  },
  brows: {
    [makeup.id]: { amount: 0.3, hue: 0.06, richness: 0.3, depth: 0.7 },
  },
  haircolor: { [recolor.id]: { amount: 0.6, hue: 0.03, lightness: 0.3 } },
  eyecolor: { [recolor.id]: { amount: 0.6, hue: 0.55, lightness: 0.2 } },
  eyeliner: {
    [makeup.id]: { amount: 0.8, hue: 0.06, richness: 0.15, depth: 1 },
  },
  contour: {
    [makeup.id]: { amount: 0.4, hue: 0.06, richness: 0.4, depth: 0.4 },
  },
  clothescolor: { [recolor.id]: { amount: 0.8, hue: 0.6 } },
  backdrop: { [backdrop.id]: { fill: 1, glow: 0.5 } },
  blur: { [backdrop.id]: { blur: 0.5 } },
  wigshine: { [wig.id]: { shine: 1 } },
  flyaways: { [wig.id]: { strands: 1 } },
  hairline: { [skin.id]: { smooth: 0.7, even: 0.8, lines: 0.7 } },
  relight: {
    [relight.id]: { strength: 0.35, darken: 0.4, front: 0.3 },
  },
};

function numbered(graph: Graph, base: string, first: number): string {
  const names = new Set(stepsIn(graph).map(({ name }) => name));
  let number = first;
  while (names.has(`${base} ${number}`)) number++;
  return `${base} ${number}`;
}

/** The name of a new step for this part of the photo, with a free number. */
export const numberedName = (graph: Graph, kind: string): string =>
  numbered(graph, title(kind), 1);

/** A name that no step has: this one, or with the first number that is free. */
export const freeName = (graph: Graph, wanted: string): string =>
  stepsIn(graph).some(({ name }) => name === wanted)
    ? numbered(graph, wanted, 2)
    : wanted;

/** The one that was asked for, or one after its kind. */
const nameOfNew = (
  { draft }: PhotoEdits,
  kind: string,
  wanted: string | undefined,
): string =>
  wanted === undefined ? numberedName(draft, kind) : freeName(draft, wanted);

/** What a new step can be told to be, instead of the usual. */
interface NewStep {
  readonly id?: string;
  readonly name?: string;
  /** The step it follows, or the branch it starts. By default it goes last. */
  readonly after?: string;
}

export const addStep = (
  edits: PhotoEdits,
  step: Step,
  after?: string,
): PhotoEdits => ({
  ...edits,
  draft: insertAfter(edits.draft, [step], after ?? edits.draft.at(-1)!.id),
});

export interface NewLayer extends NewStep {
  readonly mask?: Mask;
  readonly range?: ColorRange;
}

/** Add an overlay, neutral but for one that retouches. Its name is numbered if it is taken. */
export function addLayer(
  edits: PhotoEdits,
  kind: NewLayerKind,
  stamp: Stamp,
  own: NewLayer = {},
): PhotoEdits {
  const range = own.range ?? (kind === "range" ? everyColor : undefined);
  const layer: Layer = {
    ...globalLayer,
    id: own.id ?? stamp.id(),
    name: nameOfNew(edits, kind, own.name),
    mask: own.mask ?? newMasks[kind],
    modules: withoutDefaults(newModules[kind] ?? {}),
    ...(range && { range }),
  };
  return addStep(edits, layer, own.after);
}

export interface NewSplit extends NewStep {
  readonly blend?: Split["blend"];
  /** The ids of its branches. */
  readonly branches?: readonly string[];
}

/** Add a split. Its branches are empty, so it changes nothing yet. */
export function addSplit(
  edits: PhotoEdits,
  stamp: Stamp,
  own: NewSplit = {},
): PhotoEdits {
  // At least two, each with an id of its own.
  const ids = own.branches ?? [stamp.id(), stamp.id()];
  const split: Split = {
    id: own.id ?? stamp.id(),
    name: nameOfNew(edits, "split", own.name),
    visible: true,
    opacity: 1,
    blend: own.blend ?? "add",
    branches: ids.map((id) => ({ id, steps: [] })),
  };
  return addStep(edits, split, own.after);
}

const updateSplit = (
  edits: PhotoEdits,
  splitId: string,
  update: (split: Split) => Split,
): PhotoEdits =>
  updateStep(edits, splitId, (step) => (isSplit(step) ? update(step) : step));

export const patchSplit = (
  edits: PhotoEdits,
  splitId: string,
  patch: SplitPatch,
): PhotoEdits =>
  updateSplit(edits, splitId, (split) => ({ ...split, ...patch }));

export const addBranch = (
  edits: PhotoEdits,
  splitId: string,
  id: string,
): PhotoEdits =>
  updateSplit(edits, splitId, (split) => ({
    ...split,
    branches: [...split.branches, { id, steps: [] }],
  }));

/** The split that has this branch. */
export const splitOf = (graph: Graph, branchId: string): Split | undefined =>
  stepsIn(graph)
    .filter(isSplit)
    .find(({ branches }) => branches.some(({ id }) => id === branchId));

/** Remove a branch and what is in it, unless its split needs it. */
export function removeBranch(edits: PhotoEdits, branchId: string): PhotoEdits {
  const split = splitOf(edits.draft, branchId);
  if (!split || split.branches.length <= FewestBranches) return edits;
  const isKept = ({ id }: Branch) => id !== branchId;
  return updateSplit(edits, split.id, ({ branches, ...others }) => ({
    ...others,
    branches: branches.filter(isKept),
  }));
}

/** Remove an overlay, or a split with all that is in it. */
export const removeStep = (edits: PhotoEdits, stepId: string): PhotoEdits =>
  stepId === GlobalLayerId
    ? edits
    : { ...edits, draft: filterSteps(edits.draft, ({ id }) => id !== stepId) };

/** Remove a split, and put the steps of one of its branches in its place. */
export function joinSplit(
  edits: PhotoEdits,
  splitId: string,
  branchId: string,
): PhotoEdits {
  const split = splitOf(edits.draft, branchId);
  const branch = split?.branches.find(({ id }) => id === branchId);
  if (split?.id !== splitId || !branch) return edits;
  const draft = insertAfter(edits.draft, branch.steps, splitId);
  // Those that were in it go with it, and those that follow it stay.
  return {
    ...edits,
    draft: filterSteps(draft, (step) => step.id !== splitId),
  };
}

/** Put a step after another, or first in a branch. The global one stays. */
export function moveStep(
  edits: PhotoEdits,
  stepId: string,
  after: string,
): PhotoEdits {
  const moved = stepsIn(edits.draft).find(({ id }) => id === stepId);
  if (!moved || stepId === GlobalLayerId || stepId === after) return edits;
  const { draft } = removeStep(edits, stepId);
  return { ...edits, draft: insertAfter(draft, [moved], after) };
}

/** The overlay with the global settings. */
export const globalLayerOf = (graph: Graph): Layer =>
  layersIn(graph).find(({ id }) => id === GlobalLayerId) ?? globalLayer;

/** Whether a mask has more to it than a circle. */
const isEllipse = (mask: Mask) =>
  mask.kind === "radial" &&
  (mask.stretch !== undefined || mask.angle !== undefined);

/** Whether something that a photo has one of is not in the global overlay. */
const hasOwnPart = ({ id, modules, spots, reshape }: Layer): boolean =>
  id !== GlobalLayerId &&
  Boolean(modules[crop.id] ?? modules[lens.id] ?? spots ?? reshape);

/** The formats below that this build can read, which are all of them. */
export const KnownFormats: ReadonlySet<number> = new Set([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
]);

/**
 * Which builds of Fade can read these edits: 1 for all that have versions, 2
 * for those that know of splits, 3 for those that know of color ranges, 4 for
 * those that know of pictures, 5 for those that know of removed objects, 6 for
 * those that can bend a photo, 7 for those that know of ellipses, 8 for those
 * that know of pins and notes, 9 for those that look for the crop, the lens and
 * what is healed or bent in steps of their own, 10 for those that know of what
 * was exported, 11 for those that know of titles, 12 for those that know of
 * names for points. Others must leave them alone.
 */
export function formatOf(
  edits: PhotoEdits,
): 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 {
  const { versions, draft } = edits;
  const graphs = [draft, ...versions.map(({ stack }) => stack)];
  const layers = graphs.flatMap(layersIn);
  if (layers.some(({ names }) => names)) return 12;
  if (edits.titles) return 11;
  if (edits.exports) return 10;
  if (layers.some(hasOwnPart)) return 9;
  if (hasMarks(edits)) return 8;
  if (layers.some(({ mask }) => isEllipse(mask))) return 7;
  if (layers.some(({ reshape }) => reshape)) return 6;
  if (layers.some(({ spots }) => spots?.some(({ fill }) => fill))) return 5;
  if (layers.some(({ picture }) => picture !== undefined)) return 4;
  if (layers.some(({ range }) => range)) return 3;
  return graphs.some((graph) => graph.some(isSplit)) ? 2 : 1;
}
