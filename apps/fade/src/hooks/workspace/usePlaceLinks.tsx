import type { StudioHeaderLink } from "@shikanime-studio/design";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { projectIdOf } from "../../lib/projects/project-place";
import { currentPlaceAtom } from "../../lib/ui-atoms";
import { addressOf, editorAddress } from "../../lib/workspace/workspaces";

/** The places in the header of a wide window, greyed until photos are open. */
export function usePlaceLinks(open?: string): StudioHeaderLink[] {
  const t = useWords();
  const places = useAtomValue(placesAtom);
  const current = useAtomValue(currentPlaceAtom);
  const project = projectIdOf(current);
  return places.map(({ id, title, icon: Icon }) => ({
    href: editorAddress(project, addressOf(id)),
    label: t(title),
    icon: <Icon aria-hidden />,
    active: id === open,
    disabledMessage: current ? undefined : t("fade.openFirst"),
  }));
}
