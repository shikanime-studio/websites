import type { OpenList, Plugin } from "@shikanime-studio/plugins";
import type { Atom } from "effect/reactivity/Atom";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "../photos/fs";
import type { Placed, Target } from "./grid-boxes";
import type { PanelSpot } from "./panels";
import type { Place } from "./workspaces";
import { definePlugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

/** What a panel is told about where it is. */
export interface PanelProps {
  /** Whether it has more room across than down. */
  readonly isWide: boolean;
  readonly place: Place;
}

export interface PanelName {
  readonly title: MessageKey;
  readonly icon: LucideIcon;
}

/** One of the parts around the photo. Fade draws its frame, title and edges. */
export interface Panel extends PanelSpot, PanelName {
  /** Its name in a place, if it only holds what is of that place. */
  readonly names?: Readonly<Record<Place, PanelName>>;
  /** The least window it starts unfolded in. Smaller ones leave the photo room. */
  readonly startsIn: "any" | "medium" | "wide";
  /** Whether it has something to show for the chosen photo. */
  readonly isFor?: (photo: FileItem | null) => boolean;
  /** The panel is only there while this holds. Without it, always. */
  readonly isNeeded?: Atom<boolean>;
  readonly Show: ComponentType<PanelProps>;
}

export const nameIn = (panel: Panel, place: Place): PanelName =>
  panel.names?.[place] ?? panel;

/** The panels there are to put around the photo. */
export class PanelList extends Context.Service<PanelList, OpenList<Panel>>()(
  "fade/PanelList",
) {}

export const panelPlugin = (panel: Panel): Plugin =>
  definePlugin({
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

export interface HeldPanel {
  readonly id: string;
  /** Where it goes when it is let go, or null to stay where it is. */
  readonly to: Target | null;
}

/** The panel that is being dragged to another place. */
export const heldPanelAtom = make<HeldPanel | null>(null);
