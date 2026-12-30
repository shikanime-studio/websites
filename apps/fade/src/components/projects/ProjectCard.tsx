import type { Project } from "../../lib/projects/projects";
import { Badge } from "@astryxdesign/core/Badge";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useEffect, useId, useRef, useState } from "react";
import { useOpenProject } from "../../hooks/projects/useOpenProject";
import { useWords } from "../../i18n/messages";
import { countPhotos, isUnopened } from "../../lib/projects/projects";
import { DeleteProject } from "./DeleteProject";
import { ProjectCover } from "./ProjectCover";
import { RenameProject } from "./RenameProject";

/** One project: its photos, its name, and what can be done with it. */
export function ProjectCard({
  project,
  takesFocus,
}: {
  project: Project;
  /** Whether it was just made here, so that one press opens it. */
  takesFocus: boolean;
}) {
  const t = useWords();
  const { id, name, photos, editedAt } = project;
  const isNew = isUnopened(project);
  const { open, isOpening } = useOpenProject(project);
  const [asks, setAsks] = useState<"rename" | "delete" | null>(null);
  const date = new Date(editedAt).toLocaleDateString(
    formattingTag[useLanguage()],
    { dateStyle: "medium" },
  );

  const mark = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takesFocus) buttonRef.current?.focus();
  }, [takesFocus]);

  return (
    <article aria-label={name}>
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
        <div className="min-w-0">
          <h2 className="m-0 truncate text-base font-medium">{name}</h2>
          <p className="text-secondary m-0 mt-0.5 text-sm">
            {t("project.summary", { count: countPhotos(photos), date })}
          </p>
        </div>
        <MoreMenu
          label={t("project.more", { name })}
          size="sm"
          items={[
            { label: t("project.rename"), onClick: () => setAsks("rename") },
            { label: t("project.delete"), onClick: () => setAsks("delete") },
          ]}
        />
      </div>
      <RenameProject
        isOpen={asks === "rename"}
        onClose={() => setAsks(null)}
        project={project}
      />
      <DeleteProject
        isOpen={asks === "delete"}
        onClose={() => setAsks(null)}
        project={project}
      />
    </article>
  );
}
