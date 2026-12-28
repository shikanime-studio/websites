import type { Project } from "../../lib/projects/projects";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useNavigate } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { openProjectAtom } from "../../lib/projects/project-atoms";
import { countPhotos } from "../../lib/projects/projects";
import { DeleteProject } from "./DeleteProject";
import { ProjectCover } from "./ProjectCover";
import { RenameProject } from "./RenameProject";

/** One project: its photos, its name, and what can be done with it. */
export function ProjectCard({ project }: { project: Project }) {
  const t = useWords();
  const { id, name, photos, editedAt } = project;
  const [opening, open] = useAtom(openProjectAtom, { mode: "promiseExit" });
  const [asks, setAsks] = useState<"rename" | "delete" | null>(null);
  const navigate = useNavigate();
  const toast = useToast();
  const date = new Date(editedAt).toLocaleDateString(
    formattingTag[useLanguage()],
    { dateStyle: "medium" },
  );

  const enter = async () => {
    const exit = await open(id);
    if (Exit.isSuccess(exit)) void navigate({ to: "/" });
    else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({ body: t("project.openFailed", { name }), type: "error" });
    }
  };

  return (
    <article aria-label={name}>
      <button
        type="button"
        aria-label={t("project.open", { name })}
        className="group block w-full cursor-pointer border-0 bg-transparent p-0"
        disabled={opening.waiting}
        onClick={() => void enter()}
      >
        <ProjectCover id={id} />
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
