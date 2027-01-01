import { StudioTabBar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useProjectsHome } from "../../hooks/projects/useProjectsHome";
import { usePhotosLink } from "../../hooks/workspace/usePhotosLink";
import { useWords } from "../../i18n/messages";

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
  const photos = usePhotosLink(place);
  return (
    <StudioTabBar
      home={useProjectsHome(isHome)}
      label={t("nav.phone")}
      renderLink={RouterLink}
      tabs={[photos]}
    />
  );
}
