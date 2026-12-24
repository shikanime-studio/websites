import type { Mask, ModuleSettings, Overlay } from "@shikanime-studio/images";
import { paramValues } from "@shikanime-studio/images";
import { Equal } from "effect";
import { z } from "zod";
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

/** Plugin id, then parameter, to value. Only what differs from the default. */
const modulesSchema = z.record(z.string(), z.record(z.string(), z.number()));

const maskSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("all") }),
  z.object({
    kind: z.literal("linear"),
    angle: z.number(),
    position: z.number(),
    softness: z.number(),
    inverted: z.boolean(),
  }),
  z.object({
    kind: z.literal("radial"),
    x: z.number(),
    y: z.number(),
    size: z.number(),
    softness: z.number(),
    inverted: z.boolean(),
  }),
]) satisfies z.ZodType<Mask>;

const layerSchema = z.object({
  id: z.string(),
  name: z.string(),
  visible: z.boolean(),
  opacity: z.number(),
  mask: maskSchema,
  modules: modulesSchema,
});

const stackSchema = z.array(layerSchema).min(1);

const versionSchema = z.object({
  id: z.string(),
  parent: z.string().nullable(),
  label: z.string(),
  createdAt: z.number(),
  stack: stackSchema,
});

const forkSchema = z.object({
  id: z.string(),
  name: z.string(),
  head: z.string(),
});

export const photoEditsSchema = z
  .object({
    versions: z.array(versionSchema).min(1),
    forks: z.array(forkSchema).min(1),
    fork: z.string(),
    draft: stackSchema,
  })
  .refine(({ versions, forks, fork }) => {
    const ids = new Set(versions.map(({ id }) => id));
    return (
      forks.some(({ id }) => id === fork) &&
      forks.every(({ head }) => ids.has(head)) &&
      versions.every(({ parent }) => parent === null || ids.has(parent))
    );
  }, "The history refers to something it does not contain");

/** One overlay of a stack. */
export type Layer = z.infer<typeof layerSchema>;
export type Version = z.infer<typeof versionSchema>;
export type PhotoEdits = z.infer<typeof photoEditsSchema>;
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
    return Object.entries(plugin.params)
      .filter(([param]) => old![param] !== now![param])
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
  const changes = [
    ...added.map(({ name }) => `Add ${name}`),
    ...removed.map(({ name }) => `Remove ${name}`),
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
  }
  if (changes.length > 2) return `${changes.length} changes`;
  return changes.join(", ") || "No change";
}

function append(
  edits: PhotoEdits,
  stack: Layer[],
  label: string,
  stamp: Stamp,
): PhotoEdits {
  const version: Version = {
    id: stamp.id(),
    parent: currentFork(edits).head,
    label,
    createdAt: stamp.now(),
    stack,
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
} as const satisfies Record<string, Mask>;

export type NewLayerKind = keyof typeof newMasks;

/** Put a neutral overlay on top. */
export function addLayer(
  edits: PhotoEdits,
  kind: NewLayerKind,
  stamp: Stamp,
): PhotoEdits {
  const names = new Set(edits.draft.map(({ name }) => name));
  let number = 1;
  while (names.has(`${title(kind)} ${number}`)) number++;
  return {
    ...edits,
    draft: [
      ...edits.draft,
      {
        ...globalLayer,
        id: stamp.id(),
        name: `${title(kind)} ${number}`,
        mask: newMasks[kind],
      },
    ],
  };
}

export const removeLayer = (
  edits: PhotoEdits,
  layerId: string,
): PhotoEdits =>
  layerId === GlobalLayerId
    ? edits
    : { ...edits, draft: edits.draft.filter(({ id }) => id !== layerId) };

/** What the renderer draws: the visible overlays, bottom first. */
export const visibleOverlays = (stack: readonly Layer[]): Overlay[] =>
  stack
    .filter(({ visible }) => visible)
    .map(({ modules, mask, opacity }) => ({ modules, mask, opacity }));
