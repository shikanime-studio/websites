import type { Mask, ModuleSettings, Overlay, Spot } from "@shikanime-studio/images";
import { OverlaySchema, paramValues } from "@shikanime-studio/images";
import { Equal, Schema } from "effect";
import { findPlugin } from "./plugins";

/**
 * How a photo is edited, as data. Nothing here touches pixels, storage or
 * React.
 *
 * A photo is a stack of overlays. The first one covers the whole image and
 * holds the global, Lightroom-style settings; the others can be masked. Every
 * version keeps a whole stack and points at the one it came from, so any of
 * them can be restored or forked, and none is ever rewritten.
 */

const LayerSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  visible: Schema.Boolean,
  ...OverlaySchema.fields,
});

const StackSchema = Schema.Array(LayerSchema).check(Schema.isMinLength(1));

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
  stack: StackSchema,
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
  draft: StackSchema,
}).check(
  Schema.makeFilter(({ versions, forks, fork }) => {
    const ids = new Set(versions.map(({ id }) => id));
    return (
      (forks.some(({ id }) => id === fork) &&
        forks.every(({ head }) => ids.has(head)) &&
        versions.every(({ parent }) => parent === null || ids.has(parent))) ||
      "The history refers to something it does not contain"
    );
  }),
);

/** One overlay of a stack. */
export type Layer = typeof LayerSchema.Type;
export type Version = typeof VersionSchema.Type;
export type PhotoEdits = typeof PhotoEditsSchema.Type;
export type LayerPatch = Partial<Pick<Layer, "visible" | "opacity" | "mask">>;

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

export const currentFork = (edits: PhotoEdits) => find(edits.forks, edits.fork);

const headOf = (edits: PhotoEdits): Version =>
  find(edits.versions, currentFork(edits).head);

/** The current fork's versions, newest first. */
export function history(edits: PhotoEdits): Version[] {
  const byId = new Map(edits.versions.map((version) => [version.id, version]));
  const result: Version[] = [];
  let version = byId.get(currentFork(edits).head);
  while (version) {
    result.push(version);
    version = version.parent ? byId.get(version.parent) : undefined;
  }
  return result;
}

/** By value, and whatever the order the settings were made in. */
const same = (a: unknown, b: unknown): boolean => Equal.equals(a, b);

const title = (key: string): string => key[0]!.toUpperCase() + key.slice(1);

/** "Exposure 0.20" for each parameter that differs. */
function changedParams(before: ModuleSettings, after: ModuleSettings) {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...ids].flatMap((id) => {
    const plugin = findPlugin(id);
    if (!plugin) return [];
    const [old, now] = [before, after].map((m) => paramValues(plugin, m));
    const changed = Object.entries(plugin.params).filter(
      ([param]) => old![param] !== now![param],
    );
    // Its numbers are pulled at together, and say little on their own.
    if (plugin.kind === "frame") return changed.length > 0 ? [plugin.label] : [];
    return changed
      .map(([param, { label }]) => `${label} ${now![param]!.toFixed(2)}`);
  });
}

/** Name a version after what changed in it. */
export function describeChange(
  before: readonly Layer[],
  after: readonly Layer[],
): string {
  const added = after.filter(({ id }) => !before.some((l) => l.id === id));
  const removed = before.filter(({ id }) => !after.some((l) => l.id === id));
  const kept = (stack: readonly Layer[], other: readonly Layer[]) =>
    stack.map(({ id }) => id).filter((id) => other.some((l) => l.id === id));
  const isMoved = !same(kept(before, after), kept(after, before));
  const changes = [
    ...added.map(({ name }) => `Add ${name}`),
    ...removed.map(({ name }) => `Remove ${name}`),
    ...(isMoved ? ["Reorder overlays"] : []),
  ];
  for (const layer of after) {
    const old = before.find(({ id }) => id === layer.id);
    if (!old) continue;
    const prefix = layer.id === GlobalLayerId ? "" : `${layer.name}: `;
    changes.push(
      ...changedParams(old.modules, layer.modules).map((c) => prefix + c),
    );
    if (layer.visible !== old.visible) {
      changes.push(`${layer.visible ? "Show" : "Hide"} ${layer.name}`);
    }
    if (layer.opacity !== old.opacity) changes.push(`${prefix}Opacity`);
    if (!same(layer.mask, old.mask)) changes.push(`${prefix}Mask`);
    if (!same(layer.spots ?? [], old.spots ?? [])) changes.push("Heal");
  }
  if (changes.length > 2) return `${changes.length} changes`;
  return changes.join(", ") || "No change";
}

function append(
  edits: PhotoEdits,
  stack: readonly Layer[],
  label: string,
  stamp: Stamp,
  author?: Author,
): PhotoEdits {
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

/** Turn the draft into a version; the same value back when nothing changed. */
export function commit(edits: PhotoEdits, stamp: Stamp): PhotoEdits {
  const { stack } = headOf(edits);
  if (same(stack, edits.draft)) return edits;
  return append(edits, edits.draft, describeChange(stack, edits.draft), stamp);
}

/** Go on from another stack, as a version of its own. What was there is kept. */
export function replaceDraft(
  edits: PhotoEdits,
  stack: readonly Layer[],
  label: string,
  stamp: Stamp,
  author?: Author,
): PhotoEdits {
  if (same(stack, edits.draft)) return edits;
  return append(commit(edits, stamp), stack, label, stamp, author);
}

const RestoreLabel = /^Restore "(.*)"$/;

/** Return to a version by adding a copy of it, so what followed is kept. */
export function restore(
  edits: PhotoEdits,
  versionId: string,
  stamp: Stamp,
): PhotoEdits {
  const saved = commit(edits, stamp);
  const { stack, label } = find(saved.versions, versionId);
  if (same(stack, saved.draft)) return saved;
  const from = label.replace(RestoreLabel, "$1");
  return append(saved, stack, `Restore "${from}"`, stamp);
}

/** Start a separate line of edits from a version, and switch to it. */
export function forkFrom(
  edits: PhotoEdits,
  versionId: string,
  stamp: Stamp,
): PhotoEdits {
  const saved = commit(edits, stamp);
  const { id: head, stack } = find(saved.versions, versionId);
  const fork = { id: stamp.id(), name: `Fork ${saved.forks.length}`, head };
  return {
    ...saved,
    forks: [...saved.forks, fork],
    fork: fork.id,
    draft: stack,
  };
}

export function switchFork(
  edits: PhotoEdits,
  forkId: string,
  stamp: Stamp,
): PhotoEdits {
  const saved = commit(edits, stamp);
  const { head } = find(saved.forks, forkId);
  return {
    ...saved,
    fork: forkId,
    draft: find(saved.versions, head).stack,
  };
}

const updateLayer = (
  edits: PhotoEdits,
  layerId: string,
  update: (layer: Layer) => Layer,
): PhotoEdits => ({
  ...edits,
  draft: edits.draft.map((layer) =>
    layer.id === layerId ? update(layer) : layer,
  ),
});

/** A default is not stored, so moving a slider back leaves no trace. */
function withParam(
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

export const setParam = (
  edits: PhotoEdits,
  layerId: string,
  module: string,
  param: string,
  value: number,
): PhotoEdits =>
  updateLayer(edits, layerId, (layer) => ({
    ...layer,
    modules: withParam(layer.modules, module, param, value),
  }));

/** Settings that can go on any photo: a crop is of the one it was made for. */
export const lookOf = (modules: ModuleSettings): ModuleSettings =>
  Object.fromEntries(
    Object.entries(modules).filter(([id]) => findPlugin(id)?.kind !== "frame"),
  );

/** What a masked overlay can use: the whole photo was taken with one lens. */
const localLookOf = (modules: ModuleSettings): ModuleSettings =>
  Object.fromEntries(
    Object.entries(lookOf(modules)).filter(
      ([id]) => findPlugin(id)?.kind !== "lens",
    ),
  );

/** Give an overlay this look, in place of its own. Its crop stays. */
export const setModules = (
  edits: PhotoEdits,
  layerId: string,
  modules: ModuleSettings,
): PhotoEdits =>
  updateLayer(edits, layerId, (layer) => {
    const look = lookOf(layer.modules);
    const others = Object.entries(layer.modules).filter(([id]) => !(id in look));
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
  updateLayer(edits, layerId, (layer) => {
    // The global overlay is what makes the panel global: its mask is fixed.
    const { mask = layer.mask, ...rest } = patch;
    return {
      ...layer,
      ...rest,
      mask: layerId === GlobalLayerId ? layer.mask : mask,
    };
  });

/** Heal these spots of the photo, and no others. */
export const setSpots = (
  edits: PhotoEdits,
  spots: readonly Spot[],
): PhotoEdits =>
  updateLayer(edits, GlobalLayerId, ({ spots: _, ...layer }) =>
    spots.length > 0 ? { ...layer, spots } : layer,
  );

export const NewLayerKinds = ["linear", "radial", "brush"] as const;
export type NewLayerKind = (typeof NewLayerKinds)[number];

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
} as const satisfies Record<NewLayerKind, Mask>;

const insertAfter = (stack: readonly Layer[], layer: Layer, after: string) =>
  stack.flatMap((other) => (other.id === after ? [other, layer] : [other]));

/** What a new overlay can be told to be, instead of the usual. */
export interface NewLayer extends Partial<Pick<Layer, "id" | "name" | "mask">> {
  /** The overlay it follows. By default it goes on top. */
  readonly after?: string;
}

/** Add a neutral overlay. Its name is numbered if it is taken. */
export function addLayer(
  edits: PhotoEdits,
  kind: NewLayerKind,
  stamp: Stamp,
  own: NewLayer = {},
): PhotoEdits {
  const names = new Set(edits.draft.map(({ name }) => name));
  const base = own.name ?? title(kind);
  let name = own.name ?? `${base} 1`;
  for (let i = own.name ? 2 : 1; names.has(name); i++) name = `${base} ${i}`;
  const layer: Layer = {
    ...globalLayer,
    id: own.id ?? stamp.id(),
    name,
    mask: own.mask ?? newMasks[kind],
  };
  const top = edits.draft.at(-1)!.id;
  return {
    ...edits,
    draft: insertAfter(edits.draft, layer, own.after ?? top),
  };
}

export const removeLayer = (
  edits: PhotoEdits,
  layerId: string,
): PhotoEdits =>
  layerId === GlobalLayerId
    ? edits
    : { ...edits, draft: edits.draft.filter(({ id }) => id !== layerId) };

/** Put an overlay right after another. The global one stays at the bottom. */
export function moveLayer(
  edits: PhotoEdits,
  layerId: string,
  after: string,
): PhotoEdits {
  if (layerId === GlobalLayerId || layerId === after) return edits;
  const moved = find(edits.draft, layerId);
  const others = edits.draft.filter((layer) => layer !== moved);
  return { ...edits, draft: insertAfter(others, moved, after) };
}

/** What the renderer draws: the visible overlays, bottom first. */
export const visibleOverlays = (stack: readonly Layer[]): Overlay[] =>
  stack
    .filter(({ visible }) => visible)
    .map(({ modules, mask, opacity, spots }) => ({
      ...{ modules, mask, opacity },
      ...(spots && { spots }),
    }));
