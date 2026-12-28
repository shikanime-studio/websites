import type { StudioHeaderLink } from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { addressOf, searchOf } from "../../lib/workspace/workspaces";

/** The places in the header of a wide window, from any page. */
export function usePlaceLinks(open?: string): StudioHeaderLink[] {
  const t = useWords();
  const places = useAtomValue(placesAtom);
  return places.map(({ id, title, icon: Icon }) => ({
    href: `/${searchOf(addressOf(id))}`,
    label: t(title),
    icon: <Icon aria-hidden />,
    active: id === open,
  }));
}
