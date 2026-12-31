import type { ProjectEntry } from "../../lib/projects/project-entries";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { countPhotos } from "../../lib/projects/projects";

/** How many photos and since when, or whose it is when it isn't here. */
export function ProjectSummary({
  project: { local, online },
}: {
  project: ProjectEntry;
}) {
  const t = useWords();
  const tag = formattingTag[useLanguage()];
  const summary = local
    ? t("project.summary", {
        count: countPhotos(local.photos),
        date: new Date(local.editedAt).toLocaleDateString(tag, {
          dateStyle: "medium",
        }),
      })
    : t("sharing.ofOwner", { name: online?.owner.name ?? "" });
  return <p className="text-secondary m-0 mt-0.5 text-sm">{summary}</p>;
}
