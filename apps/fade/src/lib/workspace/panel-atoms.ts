import type { OpenList } from "@shikanime-studio/plugins";
import type { Atom } from "effect/reactivity/Atom";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { Title } from "../../i18n/titles";
import type { FileItem } from "../photos/fs";
import type { Spot } from "./grid";
import type { Box, Placed, Target } from "./grid-boxes";
import type { PanelSpot } from "./panels";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

/** What a panel is told about where it is. */
export interface PanelProps {
  /** Whether it has more room across than down. */
  readonly isWide: boolean;
  readonly place: string;
  /** The panel itself, as one component can draw several. */
  readonly id: string;
}

export interface PanelName {
  readonly title: Title;
  readonly icon: LucideIcon;
}

/** One of the parts around the photo. Fade draws its frame, title and edges. */
export interface Panel extends PanelSpot, PanelName {
  /** Its name in a place, if it only holds what is of that place. */
  readonly names?: Readonly<Record<string, PanelName>>;
  /**
   * The least window it starts unfolded in. Smaller ones leave the photo room,
   * and "asked" stays folded in all, until someone opens it.
   */
  readonly startsIn: "any" | "medium" | "wide" | "asked";
  /** Whether it has something to show for the chosen photo. */
  readonly isFor?: (photo: FileItem | null) => boolean;
  /** Whether there is nothing to show without a drive. */
  readonly isForDrive?: boolean;
  /** The panel is only there while this holds. Without it, always. */
  readonly isNeeded?: Atom<boolean>;
  readonly Show: ComponentType<PanelProps>;
}

export const nameIn = (panel: Panel, place: string): PanelName =>
  panel.names?.[place] ?? panel;

/** Room for an icon and a name of usual length. */
const NamedWidth = 110;

/** Whether a bar of tabs can say what each of them is, or has icons. */
export const hasRoomForNames = (
  panels: readonly Panel[],
  width: number,
): boolean => width >= panels.length * NamedWidth;

/** The panels there are to put around the photo. */
export class PanelList extends Context.Service<
  PanelList,
  OpenList.OpenList<Panel>
>()("fade/PanelList") {}

export const panelPlugin = (panel: Panel): Plugin.Plugin =>
  Plugin.make({
    id: `fade.panel.${panel.id}`,
    needs: [PanelList],
    start: Effect.gen(function* () {
      const panels = yield* PanelList;
      yield* panels.add(panel);
    }),
  });

/**
 * The panels that Fade comes with. The page that has room for them puts them
 * here, so that whatever else reads plugins does not load what draws them.
 */
export const ownPanelsAtom = keepAlive(make<readonly Panel[]>([]));

/** Where the panels are on screen now. */
export const placedAtom = make<Placed | null>(null);

export interface HeldPanels {
  /** One, or all that share a space. */
  readonly ids: readonly string[];
  /** Where they go when they are let go, or null to stay where they are. */
  readonly to: Target | null;
}

/** The panels that are being dragged to another place. */
export const heldPanelsAtom = make<HeldPanels | null>(null);

/** Where a tool goes: into a group, or to a panel of its own. */
export interface ToolTarget {
  readonly spot:
    | Spot
    | {
        readonly _tag: "group";
        readonly id: string;
        /** The tool that it comes before. Without it, it is the last. */
        readonly before?: string | undefined;
      };
  readonly mark: Box;
}

export interface HeldTool {
  readonly id: string;
  readonly to: ToolTarget | null;
}

/** The tool that is being dragged to another place. */
export const heldToolAtom = make<HeldTool | null>(null);
