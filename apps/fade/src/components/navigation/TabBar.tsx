import { useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useProjectsHome } from "../../hooks/projects/useProjectsHome";
import { useIsPhone } from "../../hooks/useIsPhone";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { useWords } from "../../i18n/messages";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { isOwnPlace } from "../../lib/workspace/workspaces";

/**
 * The pages of Fade under the thumb, the same on every page and in the editor,
 * so that nobody has to look for them again.
 */
export function TabBar({
  isHome = false,
  place,
}: {
  isHome?: boolean;
  /** The place that is open, in the editor. */
  place?: string;
}) {
  const t = useWords();
  const isPhone = useIsPhone();
  const places = useAtomValue(placesAtom);
  // The place of a plugin is made of panels, which take a wider window.
  const links = usePlaceLinks(place).filter(
    (_, index) => !isPhone || isOwnPlace(places[index]?.id),
  );
  return (
    <StudioTabBar
      home={useProjectsHome(isHome)}
      label={t("nav.phone")}
      renderLink={RouterLink}
      tabs={links}
    />
  );
}
