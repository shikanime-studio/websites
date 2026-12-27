import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { openedProjectAtom } from "../../lib/projects/project-atoms";
import { toolIcon } from "../icons";

const Icon = toolIcon("project");

/**
 * What is open, which leads to the other projects. The header has no room for
 * its name in a narrow window, where only the icon shows.
 */
export function OpenProject({ isIconOnly = false }: { isIconOnly?: boolean }) {
  const t = useWords();
  const project = useAtomValue(openedProjectAtom);
  const name = project?.name ?? t("fade.projects");
  return (
    <Button
      href="/projects"
      icon={<Icon className="h-4.5 w-4.5 shrink-0" />}
      isIconOnly={isIconOnly}
      label={project ? t("project.isOpen", { name }) : name}
      size="sm"
      variant="ghost"
    >
      {!isIconOnly && <span className="max-w-48 truncate">{name}</span>}
    </Button>
  );
}
