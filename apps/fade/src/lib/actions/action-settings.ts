import type { RenderPlugin } from "@shikanime-studio/images";
import type { DraftCommand } from "../edits/edit-commands";
import type { Graph } from "../edits/edit-graph";
import { paramValues } from "@shikanime-studio/images";
import { Number, Record } from "effect";
import { layersIn } from "../edits/edit-graph";
import { GlobalLayerId } from "../edits/edits";

/** What an action is told of a photo, and what is made of its answer. */

export type Settings = Readonly<
  Record<string, Readonly<Record<string, number>>>
>;

/** The crop, the lens and a fill are of one photo, and no slider that others share. */
const isForActions = ({ kind }: RenderPlugin): boolean =>
  kind !== "frame" && kind !== "lens" && kind !== "patch";

const globalModules = (graph: Graph) =>
  layersIn(graph).find(({ id }) => id === GlobalLayerId)?.modules ?? {};

/** Where all sliders are in the first step, which every photo has. */
export const settingsOf = (
  graph: Graph,
  plugins: readonly RenderPlugin[],
): Settings => {
  const modules = globalModules(graph);
  return Record.fromEntries(
    plugins
      .filter(isForActions)
      .map((plugin) => [plugin.id, paramValues(plugin, modules)]),
  );
};

/** A slider to move, and where to. */
export interface Move {
  readonly module: string;
  readonly param: string;
  readonly value: number;
}

/**
 * The sliders to move for what an action asks. Each stays within its bounds, and
 * one that there is not, or that is there already, is passed over.
 */
export function movesFor(
  asked: Settings,
  graph: Graph,
  plugins: readonly RenderPlugin[],
): readonly Move[] {
  const modules = globalModules(graph);
  return plugins.filter(isForActions).flatMap((plugin) => {
    const now = paramValues(plugin, modules);
    const wanted = Record.has(asked, plugin.id) ? asked[plugin.id]! : {};
    return Object.entries(plugin.params).flatMap(
      ([param, { min: minimum, max: maximum }]): readonly Move[] => {
        if (!Record.has(wanted, param)) return [];
        const value = Number.clamp(wanted[param]!, { minimum, maximum });
        return value === now[param]
          ? []
          : [{ module: plugin.id, param, value }];
      },
    );
  });
}

/** Moving them in the first step. */
export const commandsFor = (moves: readonly Move[]): readonly DraftCommand[] =>
  moves.map((move) => ({ _tag: "adjust", layer: GlobalLayerId, ...move }));
