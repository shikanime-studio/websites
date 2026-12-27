import { Button } from "@astryxdesign/core/Button";
import { useAtomValue } from "@effect/atom-react";
import { Images } from "lucide-react";
import { openedProjectAtom } from "../lib/project-atoms";

/** What is open, which leads to the other projects. */
export function OpenProject() {
  const project = useAtomValue(openedProjectAtom);
  const name = project?.name ?? "Projects";
  return (
    <Button
      href="/projects"
      icon={<Images className="h-4 w-4 shrink-0" />}
      label={project ? `Projects, ${name} is open` : name}
      size="sm"
      variant="ghost"
    >
      <span className="max-w-24 truncate sm:max-w-48">{name}</span>
    </Button>
  );
}
