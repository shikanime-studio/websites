import type { OpenList } from "@shikanime-studio/plugins";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { MessageKey } from "../../i18n/messages";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { PlaceIcons } from "../icons";

/** Where one is in a window with room for panels, which are its own there. */
export interface Place {
  /** Also what it is called in the address, so no name of a workspace. */
  readonly id: string;
  readonly title: MessageKey;
  readonly icon: LucideIcon;
  /** Lower ones come first in the header. */
  readonly order: number;
  /** What its preview shows. Without it, the chosen photo. */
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

export const library: Place = {
  id: "library",
  title: "place.library",
  icon: PlaceIcons.library,
  order: 10,
};
export const edit: Place = {
  id: "edit",
  title: "place.edit",
  icon: PlaceIcons.edit,
  order: 20,
};

/** What leaves Fade, and as which file. */
export const exporting: Place = {
  id: "export",
  title: "workspace.export",
  icon: PlaceIcons.export,
  order: 30,
};

/**
 * Those that Fade comes with. Every page has them in its header, so what draws
 * them is only put here by the page that does.
 */
export const ownPlacesAtom = keepAlive(
  make<readonly Place[]>([library, edit, exporting]),
);
