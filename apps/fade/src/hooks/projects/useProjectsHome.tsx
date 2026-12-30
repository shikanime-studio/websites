import type { StudioHome } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";

const ProjectIcon = toolIcon("project");

/** The first page of Fade, called by what it holds: that is where work starts. */
export function useProjectsHome(active = false): StudioHome {
  const t = useWords();
  return {
    href: "/projects",
    active,
    label: t("fade.projects"),
    icon: <ProjectIcon aria-hidden />,
  };
}
