import { Banner } from "@astryxdesign/core/Banner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useAtomValue } from "@effect/atom-react";
import { StudioWaiting } from "@shikanime-studio/design";
import { GuideOffer } from "@shikanime-studio/foundation/guide/offer";
import * as stylex from "@stylexjs/stylex";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { toolIcon } from "../../lib/icons";
import { projectsAtom } from "../../lib/projects/project-atoms";
import { ProjectCard } from "./ProjectCard";

const ProjectIcon = toolIcon("project");

const styles = stylex.create({
  cover: { aspectRatio: "3 / 2" },
});

/** The projects there are, the last one changed first. */
export function ProjectList({ focused }: { focused: string | undefined }) {
  const t = useWords();
  const why = useWhy();
  const result = useAtomValue(projectsAtom);
  if (AsyncResult.isFailure(result)) {
    return (
      <Banner
        status="error"
        title={t("project.listFailed")}
        description={why(result.cause)}
      />
    );
  }
  if (!AsyncResult.isSuccess(result)) {
    return <ProjectsLoading />;
  }
  if (result.value.length === 0) {
    return (
      <EmptyState
        title={t("project.none")}
        description={t("project.noneWhy")}
        icon={<ProjectIcon className="h-16 w-16 opacity-30" />}
        actions={<GuideOffer />}
      />
    );
  }
  return (
    <ul
      aria-label={t("fade.projects")}
      className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-10 p-0 sm:grid-cols-2 lg:grid-cols-3"
    >
      {result.value.map((project) => (
        <li key={project.id} className="min-w-0">
          <ProjectCard project={project} takesFocus={project.id === focused} />
        </li>
      ))}
    </ul>
  );
}

/** The outline of a few projects, where they will be. */
function ProjectsLoading() {
  return (
    <StudioWaiting>
      <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex flex-col gap-3">
            <Skeleton height="auto" index={index} xstyle={styles.cover} />
            <Skeleton height={18} index={index} width="60%" />
            <Skeleton height={14} index={index} width="40%" />
          </div>
        ))}
      </div>
    </StudioWaiting>
  );
}
