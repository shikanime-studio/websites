import type { StudioHeaderLink } from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { addressOf, searchOf } from "../../lib/workspace/workspaces";
import { useHasPhotos } from "../photos/useHasPhotos";

/** The places in the header of a wide window, greyed until photos are open. */
export function usePlaceLinks(open?: string): StudioHeaderLink[] {
  const t = useWords();
  const places = useAtomValue(placesAtom);
  const hasPhotos = useHasPhotos();
  return places.map(({ id, title, icon: Icon }) => ({
    href: `/${searchOf(addressOf(id))}`,
    label: t(title),
    icon: <Icon aria-hidden />,
    active: id === open,
    disabledMessage: hasPhotos ? undefined : t("fade.openFirst"),
  }));
}
