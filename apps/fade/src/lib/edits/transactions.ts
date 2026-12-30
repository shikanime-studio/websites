import type {
  Control,
  ModuleSettings,
  RenderPlugin,
} from "@shikanime-studio/images";
import type { DraftCommand } from "./edit-commands";
import type { Graph, Layer } from "./edit-graph";
import { paramsOf, paramValues } from "@shikanime-studio/images";
import { Equal } from "effect";
import { findPlugin } from "../plugins/plugins";
import { isMasked, isSplit, lastWhole } from "./edit-graph";
import { GlobalLayerId, lookOf } from "./edits";

/**
 * Which step an edit goes to. Each thing that is done to the whole photo is a
 * step of its own, after the chosen one. Moving the same slider, wheel or curve
 * again changes the chosen step. A step with a mask keeps all that is done to
 * its part of the photo, so that there is one mask to change.
 */

/** All that moves the same line, wheel or picture, also by a slider. */
const heldBy = (control: Control): readonly string[] =>
  control.kind === "points"
    ? [
        ...paramsOf(control),
        ...control.over.points.map(({ param }) => param),
        control.strength,
      ]
    : paramsOf(control);

/** What is moved as one: the parameters, and what a step with them is called. */
export function pieceOf(plugin: RenderPlugin, param: string) {
  const { apart, controls = [], label, params } = plugin;
  if (!apart) return { params: Object.keys(params), name: label };
  const control = controls.find((one) => heldBy(one).includes(param));
  if (control) return { params: heldBy(control), name: control.label };
  const { group, place } = params[param] ?? {};
  // What is folded away is about the rest of its group, such as the limits of a
  // curve: a softness does nothing in a step without its limit.
  const held = controls.flatMap(heldBy);
  const folded = Object.keys(params).filter(
    (name) =>
      params[name]!.place === "folded" &&
      params[name]!.group === group &&
      !held.includes(name),
  );
  const piece = place === "folded" ? folded : [param];
  return { params: piece, name: params[piece[0]!]?.label ?? param };
}

/** Whether a step still has the name that it was given for this. */
const isNamedFor = (name: string, piece: string): boolean =>
  name === piece ||
  (name.startsWith(`${piece} `) && !Number.isNaN(+name.slice(piece.length)));

const isEmpty = ({ modules, picture }: Layer): boolean =>
  Object.keys(modules).length === 0 && picture === undefined;

/** Whether what is done next goes into this step, whatever it is. */
export const takesAll = (layer: Layer): boolean =>
  isMasked(layer) || (layer.id !== GlobalLayerId && isEmpty(layer));

interface Setting {
  readonly module: string;
  readonly param: string;
  readonly value: number;
}

/** Whether this is all that the step does, and it was made for it. */
function isUndone(layer: Layer, { module, param, value }: Setting): boolean {
  const { [module]: settings = {}, ...others } = layer.modules;
  const plugin = findPlugin(module);
  return (
    plugin !== undefined &&
    layer.id !== GlobalLayerId &&
    !isMasked(layer) &&
    layer.picture === undefined &&
    value === plugin.params[param]?.default &&
    Object.keys(others).length === 0 &&
    Object.keys(settings).every((name) => name === param) &&
    isNamedFor(layer.name, pieceOf(plugin, param).name)
  );
}

/** Whether this step already has what moves with this parameter. */
const hasPiece = (layer: Layer, plugin: RenderPlugin, param: string) => {
  const values = layer.modules[plugin.id] ?? {};
  return pieceOf(plugin, param).params.some((name) => name in values);
};

/** Whether moving this goes on in the step, rather than in a new one after. */
export const staysIn = (
  layer: Layer,
  plugin: RenderPlugin,
  param: string,
): boolean => takesAll(layer) || hasPiece(layer, plugin, param);

/** The commands that move a slider while this step is chosen. */
export function adjusting(
  layer: Layer,
  setting: Setting,
  newId: () => string,
): readonly DraftCommand[] {
  const { module, param, value } = setting;
  const plugin = findPlugin(module);
  const adjust = (id: string): DraftCommand => ({
    ...{ _tag: "adjust", layer: id },
    ...{ module, param, value },
  });
  // The photo has one lens, and one crop, wherever that is.
  if (!plugin || plugin.kind === "lens" || plugin.kind === "frame") {
    return [adjust(GlobalLayerId)];
  }
  const piece = pieceOf(plugin, param);
  if (isMasked(layer) || hasPiece(layer, plugin, param)) {
    return isUndone(layer, setting)
      ? [{ _tag: "removeStep", id: layer.id }]
      : [adjust(layer.id)];
  }
  // It is where it was.
  if (value === plugin.params[param]?.default) return [];
  if (takesAll(layer)) return [adjust(layer.id)];
  const id = newId();
  return [
    { _tag: "addLayer", kind: "whole", id, name: piece.name, after: layer.id },
    adjust(id),
  ];
}

/** The step where a slider of the whole photo is moved on, if it has one. */
export const holderOf = (
  graph: Graph,
  plugin: RenderPlugin,
  param: string,
): Layer | undefined => {
  const { params } = pieceOf(plugin, param);
  return lastWhole(graph, ({ modules }) =>
    params.some((one) => one in (modules[plugin.id] ?? {})),
  );
};

/** Where a plugin's sliders are, for someone who names no step. */
export const heldSettings = (
  graph: Graph,
  plugin: RenderPlugin,
): Readonly<Record<string, number>> =>
  Object.fromEntries(
    Object.keys(plugin.params).flatMap((param) => {
      const { [plugin.id]: held } =
        holderOf(graph, plugin, param)?.modules ?? {};
      const value = held?.[param];
      return value === undefined ? [] : [[param, value]];
    }),
  );

/**
 * What someone who names no step does to the whole photo, as commands on steps.
 * It changes the last step that has it, or adds one at the end. Back where it
 * started, the step goes.
 */
export function onItsStep(
  graph: Graph,
  command: DraftCommand,
  newId: () => string,
): readonly DraftCommand[] {
  if (command._tag !== "adjust" || command.layer !== GlobalLayerId) {
    return [command];
  }
  const { module, param, value } = command;
  const plugin = findPlugin(module);
  const spec = plugin?.params[param];
  const isOfPhoto = plugin?.kind === "lens" || plugin?.kind === "frame";
  if (!plugin || !spec || isOfPhoto) return [command];
  const holder = holderOf(graph, plugin, param);
  if (holder) {
    return isUndone(holder, command)
      ? [{ _tag: "removeStep", id: holder.id }]
      : [{ ...command, layer: holder.id }];
  }
  if (value === spec.default) return [command];
  const id = newId();
  const { name } = pieceOf(plugin, param);
  return [
    { _tag: "addLayer", kind: "whole", id, name },
    { ...command, layer: id },
  ];
}

/** The step for a plugin's picture, and the command that adds it if need be. */
export function hosting(
  layer: Layer,
  plugin: RenderPlugin,
  newId: () => string,
): { readonly id: string; readonly commands: readonly DraftCommand[] } {
  const isThere = layer.picture !== undefined || plugin.id in layer.modules;
  if (takesAll(layer) || isThere) return { id: layer.id, commands: [] };
  const [id, after, name] = [newId(), layer.id, plugin.label];
  return {
    id,
    commands: [{ _tag: "addLayer", kind: "whole", id, name, after }],
  };
}

/** Whether a step is one of these looks as it is, which another can replace. */
export const tryingLook = (
  layer: Layer,
  looks: ReadonlyArray<{ readonly modules: ModuleSettings }>,
): boolean =>
  layer.id !== GlobalLayerId &&
  !isMasked(layer) &&
  looks.some(({ modules }) => Equal.equals(modules, layer.modules));

/** The commands that give this look while a step is chosen. */
export function applying(
  layer: Layer,
  modules: ModuleSettings,
  name: string | undefined,
  newId: () => string,
): readonly DraftCommand[] {
  if (takesAll(layer)) {
    return [{ _tag: "applyModules", layer: layer.id, modules }];
  }
  const id = newId();
  return [
    {
      ...{ _tag: "addLayer", kind: "whole", id, after: layer.id },
      ...(name !== undefined && { name }),
    },
    { _tag: "applyModules", layer: id, modules },
  ];
}

/**
 * What the steps for the whole photo do together, as settings of one. The same
 * slider in two steps adds up. Of a wheel or a curve, the last one counts.
 */
export function lookOfPhoto(graph: Graph): ModuleSettings {
  const look: Record<string, Record<string, number>> = {};
  for (const step of graph) {
    if (isSplit(step) || isMasked(step) || !step.visible) continue;
    for (const [module, params] of Object.entries(lookOf(step.modules))) {
      const plugin = findPlugin(module);
      const before = look[module];
      if (!plugin || !before) {
        look[module] = { ...before, ...params };
        continue;
      }
      const values = paramValues(plugin, look);
      for (const [param, value] of Object.entries(params)) {
        const spec = plugin.params[param];
        const isAlone = pieceOf(plugin, param).params.length === 1;
        before[param] =
          spec && isAlone
            ? Math.min(
                spec.max,
                Math.max(spec.min, values[param]! + value - spec.default),
              )
            : value;
      }
    }
  }
  return look;
}
