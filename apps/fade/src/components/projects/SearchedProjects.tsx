import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useAtomValue } from "@effect/atom-react";
import { page } from "@shikanime-studio/foundation/pointing";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { Plus } from "lucide-react";
import { useOpenProjects } from "../../hooks/projects/useOpenProject";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { ProjectAttribute } from "../../lib/pointing/marks";
import { projectsAtom } from "../../lib/projects/project-atoms";

const ProjectIcon = toolIcon("project");

/** What the search finds outside of the editor: the projects. */
export function SearchedProjects({ children }: SearchedProps) {
  const t = useWords();
  const navigate = useNavigate();
  const { open } = useOpenProjects();
  const projects = getOrElse(useAtomValue(projectsAtom), () => []);
  const group = t("fade.projects");
  return children([
    ...projects.map((project) => ({
      ...{ id: `project:${project.id}`, group, label: project.name },
      icon: <ProjectIcon />,
      where: [{ by: ProjectAttribute, id: project.id }, page("/")],
      run: () => void open(project),
    })),
    {
      ...{ id: "new-project", group, label: t("project.new") },
      icon: <Plus />,
      where: [page("/")],
      run: () => void navigate({ to: "/", search: { new: true } }),
    },
  ]);
}
