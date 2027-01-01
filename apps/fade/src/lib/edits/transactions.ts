import type { Control, RenderPlugin } from "@shikanime-studio/images";
import type { DraftCommand } from "./edit-commands";
import type { Graph, Layer } from "./edit-graph";
import { paramsOf } from "@shikanime-studio/images";
import { findPlugin } from "../plugins/plugins";
import { lastWhole } from "./edit-graph";
import { globalLayer, GlobalLayerId } from "./edits";
import { isPhotoPart } from "./photo-parts";

/**
 * Which step an edit goes to. A step holds as many edits as someone likes, as a
 * layer does: all that is moved goes into the chosen one, and only people add
 * another. The preset stays as it is, since the next one takes its place, and so
 * do parts that a photo has one of, such as its crop. While one of those is
 * chosen, edits go to the last step that is for the whole photo.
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

/** What is moved as one: the parameters, and what older steps for it are called. */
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

/** Whether it takes what is moved: the preset and parts such as the crop don't. */
const takesEdits = (layer: Layer): boolean =>
  layer.preset === undefined && !isPhotoPart(layer);

/** The last step for the whole photo that takes edits. The first one does. */
export const lastForPhoto = (graph: Graph): Layer =>
  lastWhole(graph, takesEdits) ?? globalLayer;

/** The step that the tools change while this one is chosen. */
export const editedStep = (graph: Graph, chosen: Layer): Layer =>
  takesEdits(chosen) ? chosen : lastForPhoto(graph);

/** The step that a slider changes while this one is chosen. */
export function stepFor(graph: Graph, chosen: Layer, module: string): string {
  const kind = findPlugin(module)?.kind;
  // The photo has one lens, and one crop, wherever that is.
  return kind === "lens" || kind === "frame"
    ? GlobalLayerId
    : editedStep(graph, chosen).id;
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
 * What someone who names no step does to the whole photo. It changes the last
 * step that has the setting, or else the last one that is for the whole photo.
 */
export function onItsStep(graph: Graph, command: DraftCommand): DraftCommand {
  const isOfPoint = command._tag === "adjust" || command._tag === "namePoint";
  if (!isOfPoint || command.layer !== GlobalLayerId) return command;
  const { module, param } = command;
  const plugin = findPlugin(module);
  if (!plugin || plugin.kind === "lens" || plugin.kind === "frame") {
    return command;
  }
  const step = holderOf(graph, plugin, param) ?? lastForPhoto(graph);
  return { ...command, layer: step.id };
}
