import { Banner } from "@astryxdesign/core/Banner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioNotYet, StudioStillComing } from "@shikanime-studio/design";
import { StudioLongList } from "@shikanime-studio/design/list";
import { GuideOffer } from "@shikanime-studio/foundation/guide/offer";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useProjectEntries } from "../../hooks/projects/useProjectEntries";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { ProjectAttribute } from "../../lib/pointing/marks";
import { projectsGrid } from "../../lib/projects/projects-grid";
import { ProjectCard } from "./ProjectCard";

const ProjectIcon = toolIcon("project");

/** The projects there are, the last one changed first. */
export function ProjectList({ focused }: { focused: string | undefined }) {
  const t = useWords();
  const why = useWhy();
  const { entries: result, isAsking } = useProjectEntries();
  if (AsyncResult.isFailure(result)) {
    return (
      <Banner
        status="error"
        title={t("project.listFailed")}
        description={why(result.cause)}
      />
    );
  }
  if (!AsyncResult.isSuccess(result)) return <StudioNotYet />;
  if (result.value.length === 0) {
    return isAsking ? (
      <StudioNotYet />
    ) : (
      <EmptyState
        title={t("project.none")}
        description={t("project.noneWhy")}
        icon={<ProjectIcon className="h-16 w-16 opacity-30" />}
        actions={<GuideOffer />}
      />
    );
  }
  return (
    <>
      {isAsking && <StudioStillComing />}
      <StudioLongList
        aria-label={t("fade.projects")}
        className={`m-0 list-none p-0 ${projectsGrid}`}
        items={result.value}
        keyOf={({ id }) => id}
        mark={{ by: ProjectAttribute, as: ({ id }) => id }}
      >
        {(project, place) => (
          <li {...place} className="min-w-0">
            <ProjectCard
              project={project}
              takesFocus={project.id === focused}
            />
          </li>
        )}
      </StudioLongList>
    </>
  );
}
