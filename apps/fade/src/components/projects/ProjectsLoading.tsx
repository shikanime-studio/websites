import { StudioCardsLoading } from "@shikanime-studio/design";
import { projectsGrid } from "../../lib/projects/projects-grid";

/** The outline of a few projects, where they will be. */
export function ProjectsLoading() {
  return <StudioCardsLoading className={projectsGrid} ratio="3 / 2" />;
}
