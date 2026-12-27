import type { OpenList, Plugin } from "@shikanime-studio/plugins";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "../photos/fs";
import type { Dock, PanelSpot } from "./panels";
import type { Place } from "./workspaces";
import { definePlugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

/** What a panel is told about where it is. */
export interface PanelProps {
  readonly dock: Dock;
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
  /** With its title, in pixels, until it is resized. */
  readonly height: number;
  readonly mostHeight?: number;
  /** The least window it starts out in. Smaller ones show the photo first. */
  readonly startsIn: "any" | "medium" | "wide";
  /** Whether it has something to show for the chosen photo. */
  readonly isFor?: (photo: FileItem | null) => boolean;
  readonly Show: ComponentType<PanelProps>;
}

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

export interface HeldPanel {
  readonly panel: Panel;
  /** Where it goes when it is let go: nowhere while it is over the photo. */
  readonly to: {
    readonly dock: Dock;
    readonly before?: string | undefined;
  } | null;
}

/** The panel that is being dragged to another place. */
export const heldPanelAtom = make<HeldPanel | null>(null);
