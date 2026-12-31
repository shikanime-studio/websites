import type { ProjectEntry } from "../../lib/projects/project-entries";
import type { Standing } from "./DeleteProject";
import { Badge } from "@astryxdesign/core/Badge";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import {
  StudioContextMenu,
  StudioEditableText,
} from "@shikanime-studio/design";
import { useEffect, useId, useRef, useState } from "react";
import { useOpenProject } from "../../hooks/projects/useOpenProject";
import { useRenameProject } from "../../hooks/projects/useRenameProject";
import { useWords } from "../../i18n/messages";
import { ProjectAttribute } from "../../lib/pointing/marks";
import { isUnopened } from "../../lib/projects/projects";
import { DeleteProject } from "./DeleteProject";
import { ProjectCover } from "./ProjectCover";
import { ProjectSummary } from "./ProjectSummary";
import { ProjectWhere } from "./ProjectWhere";

const standingOf = ({ online }: ProjectEntry): Standing => {
  if (!online) return "alone";
  if (online.role !== "owner") return "guest";
  return online.people.length > 1 ? "owner" : "alone";
};

interface ProjectCardProps {
  project: ProjectEntry;
  /** Whether it was just made here, so that one press opens it. */
  takesFocus: boolean;
}

type Doing = "rename" | "delete";

/** What can be done with a project. Its name is for its owner to choose. */
function useChanges(standing: Standing, onDo: (what: Doing) => void) {
  const t = useWords();
  const isGuest = standing === "guest";
  return [
    {
      isDisabled: isGuest,
      label: t("project.rename"),
      onClick: () => onDo("rename"),
    },
    {
      label: t(isGuest ? "sharing.leave" : "project.delete"),
      onClick: () => onDo("delete"),
    },
  ];
}

/** One project: its photos, its name, and what can be done with it. */
export function ProjectCard({ project, takesFocus }: ProjectCardProps) {
  const t = useWords();
  const { name } = project;
  const standing = standingOf(project);
  const opening = useOpenProject(project);
  const [doing, setDoing] = useState<Doing | null>(null);
  const items = useChanges(standing, setDoing);
  const open = {
    label: t("project.openMade"),
    onClick: () => void opening.open(),
  };
  return (
    <article aria-label={name} {...{ [ProjectAttribute]: project.id }}>
      <StudioContextMenu
        label={t("project.more", { name })}
        items={[open, ...items]}
      >
        <OpenKey {...{ project, takesFocus, opening }} />
        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <ProjectName
              project={project}
              isEditing={doing === "rename"}
              onEditingChange={(isEditing) =>
                setDoing(isEditing ? "rename" : null)
              }
            />
            <ProjectSummary project={project} />
            <ProjectWhere project={project} />
          </div>
          <MoreMenu
            label={t("project.more", { name })}
            size="sm"
            items={items}
          />
        </div>
      </StudioContextMenu>
      <DeleteProject
        isOpen={doing === "delete"}
        onClose={() => setDoing(null)}
        project={project}
        standing={standing}
      />
    </article>
  );
}

/** Its photos, which open it. */
function OpenKey({
  project,
  takesFocus,
  opening: { open, isOpening },
}: ProjectCardProps & { opening: ReturnType<typeof useOpenProject> }) {
  const t = useWords();
  const { id, name, local } = project;
  const isNew = local === null || isUnopened(local);
  const mark = useId();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takesFocus) ref.current?.focus();
  }, [takesFocus]);
  return (
    <button
      ref={ref}
      type="button"
      aria-describedby={isNew ? mark : undefined}
      aria-label={t("project.open", { name })}
      className="group relative block w-full cursor-pointer border-0 bg-transparent p-0"
      aria-busy={isOpening}
      disabled={isOpening}
      onClick={() => void open()}
    >
      <ProjectCover id={id} isOpening={isOpening} />
      {isNew && (
        <span id={mark} className="absolute top-2 left-2">
          <Badge label={t("project.unopened")} variant="info" />
        </span>
      )}
    </button>
  );
}

function ProjectName({
  project,
  isEditing,
  onEditingChange,
}: Pick<ProjectCardProps, "project"> & {
  isEditing: boolean;
  onEditingChange: (isEditing: boolean) => void;
}) {
  const t = useWords();
  const rename = useRenameProject(project);
  return (
    <h2 className="m-0 text-base font-medium">
      <StudioEditableText
        isEditing={isEditing}
        label={t("project.name")}
        value={project.name}
        onEditingChange={onEditingChange}
        onKeep={(wanted) => void rename(wanted)}
      />
    </h2>
  );
}
