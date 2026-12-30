import { useGuideTab } from "@shikanime-studio/app/guide/tab";
import { StudioTabBar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useProjectsHome } from "../../hooks/projects/useProjectsHome";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { useWords } from "../../i18n/messages";

/** The pages of Fade under the thumb. The editor has its tools there as well. */
export function TabBar({ isHome = false }: { isHome?: boolean }) {
  const t = useWords();
  const places = usePlaceLinks().map(({ disabledMessage, ...link }) => ({
    ...link,
    isDisabled: disabledMessage !== undefined,
  }));
  return (
    <StudioTabBar
      home={useProjectsHome(isHome)}
      label={t("nav.phone")}
      renderLink={RouterLink}
      tabs={[...places, useGuideTab()]}
    />
  );
}
