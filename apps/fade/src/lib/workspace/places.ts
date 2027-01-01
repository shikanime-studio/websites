import type { OpenList } from "@shikanime-studio/plugins";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { MessageKey } from "../../i18n/messages";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { WorkspaceIcons } from "../icons";

/** Where one is in a window with room for panels, which are its own there. */
export interface Place {
  /** Also what it is called in the address, so no name of a workspace. */
  readonly id: string;
  readonly title: MessageKey;
  readonly icon: LucideIcon;
  /** Lower ones come first in the header. */
  readonly order: number;
  /** What its preview shows. Without it, all photos or the one opened. */
  readonly Middle?: ComponentType;
}

/** The places there are to be in. */
export class PlaceList extends Context.Service<
  PlaceList,
  OpenList.OpenList<Place>
>()("fade/PlaceList") {}

export const placePlugin = (place: Place): Plugin.Plugin =>
  Plugin.make({
    id: `fade.place.${place.id}`,
    needs: [PlaceList],
    start: Effect.gen(function* () {
      const places = yield* PlaceList;
      yield* places.add(place);
    }),
  });

export const comparePlaces = (a: Place, b: Place): number =>
  a.order - b.order || (a.id < b.id ? -1 : Number(a.id > b.id));

/**
 * All photos of a project, or one, with what there is to do. Its id is in the
 * layouts that people saved, from when it was only to edit.
 */
export const photos: Place = {
  id: "edit",
  title: "panel.photos",
  icon: WorkspaceIcons.library,
  order: 10,
};

/** Those that Fade comes with. Plugins can add more. */
export const ownPlacesAtom = keepAlive(make<readonly Place[]>([photos]));
