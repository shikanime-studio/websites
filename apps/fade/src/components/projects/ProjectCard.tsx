import type { ProjectEntry } from "../../lib/projects/project-entries";
import type { Standing } from "./DeleteProject";
import { Badge } from "@astryxdesign/core/Badge";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import {
  StudioContextMenu,
  StudioEditableText,
} from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useEffect, useId, useRef, useState } from "react";
import { useOpenProject } from "../../hooks/projects/useOpenProject";
import { useRenameProject } from "../../hooks/projects/useRenameProject";
import { useWords } from "../../i18n/messages";
import { ProjectAttribute } from "../../lib/pointing/marks";
import { countPhotos, isUnopened } from "../../lib/projects/projects";
import { DeleteProject } from "./DeleteProject";
import { ProjectCover } from "./ProjectCover";
import { ProjectWhere } from "./ProjectWhere";

const standingOf = ({ online }: ProjectEntry): Standing => {
  if (!online) return "alone";
  if (online.role !== "owner") return "guest";
  return online.people.length > 1 ? "owner" : "alone";
};

/** One project: its photos, its name, and what can be done with it. */
export function ProjectCard({
  project,
  takesFocus,
}: {
  project: ProjectEntry;
  /** Whether it was just made here, so that one press opens it. */
  takesFocus: boolean;
}) {
  const t = useWords();
  const { id, name, local, online } = project;
  const isNew = local === null || isUnopened(local);
  const standing = standingOf(project);
  const { open, isOpening } = useOpenProject(project);
  const rename = useRenameProject(project);
  const [doing, setDoing] = useState<"rename" | "delete" | null>(null);
  const tag = formattingTag[useLanguage()];
  const summary = local
    ? t("project.summary", {
        count: countPhotos(local.photos),
        date: new Date(local.editedAt).toLocaleDateString(tag, {
          dateStyle: "medium",
        }),
      })
    : t("sharing.ofOwner", { name: online?.owner.name ?? "" });

  const mark = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takesFocus) buttonRef.current?.focus();
  }, [takesFocus]);

  const items = [
    {
      isDisabled: standing === "guest",
      label: t("project.rename"),
      onClick: () => setDoing("rename"),
    },
    {
      label: t(standing === "guest" ? "sharing.leave" : "project.delete"),
      onClick: () => setDoing("delete"),
    },
  ];
  return (
    <article aria-label={name} {...{ [ProjectAttribute]: id }}>
      <StudioContextMenu
        label={t("project.more", { name })}
        items={[
          { label: t("project.openMade"), onClick: () => void open() },
          ...items,
        ]}
      >
        <button
          ref={buttonRef}
          type="button"
          aria-describedby={isNew ? mark : undefined}
          aria-label={t("project.open", { name })}
          className="group relative block w-full cursor-pointer border-0 bg-transparent p-0"
          disabled={isOpening}
          onClick={() => void open()}
        >
          <ProjectCover id={id} />
          {isNew && (
            <span id={mark} className="absolute top-2 left-2">
              <Badge label={t("project.unopened")} variant="info" />
            </span>
          )}
        </button>
        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-base font-medium">
              <StudioEditableText
                isEditing={doing === "rename"}
                label={t("project.name")}
                value={name}
                onEditingChange={(isEditing) =>
                  setDoing(isEditing ? "rename" : null)
                }
                onKeep={(wanted) => void rename(wanted)}
              />
            </h2>
            <p className="text-secondary m-0 mt-0.5 text-sm">{summary}</p>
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
