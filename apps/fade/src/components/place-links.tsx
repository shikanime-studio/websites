import type { StudioHeaderLink } from "@shikanime-studio/design";
import type { Place } from "../lib/workspaces";
import { PlaceLabels, Places } from "../lib/workspaces";
import { PlaceIcons } from "./icons";

const Addresses: Readonly<Record<Place, string>> = {
  library: "/?workspace=library",
  edit: "/",
};

/** The places in the header of a wide window, from any page. */
export const placeLinks = (open?: Place): StudioHeaderLink[] =>
  Places.map((id) => {
    const Icon = PlaceIcons[id];
    return {
      href: Addresses[id],
      label: PlaceLabels[id],
      icon: <Icon aria-hidden />,
      active: id === open,
    };
  });
