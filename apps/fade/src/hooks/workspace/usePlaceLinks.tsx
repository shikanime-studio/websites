import type { StudioHeaderLink } from "@shikanime-studio/design";
import type { Place } from "../../lib/workspace/workspaces";
import { useWords } from "../../i18n/messages";
import { PlaceIcons } from "../../lib/icons";
import { Places } from "../../lib/workspace/workspaces";

const Addresses: Readonly<Record<Place, string>> = {
  library: "/?workspace=library",
  edit: "/",
};

/** The places in the header of a wide window, from any page. */
export function usePlaceLinks(open?: Place): StudioHeaderLink[] {
  const t = useWords();
  return Places.map((id) => {
    const Icon = PlaceIcons[id];
    return {
      href: Addresses[id],
      label: t(`place.${id}`),
      icon: <Icon aria-hidden />,
      active: id === open,
    };
  });
}
