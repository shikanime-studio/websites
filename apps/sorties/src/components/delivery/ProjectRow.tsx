import { StudioLeavingButton } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { FADE_SITE } from "../../lib/config";

/** The project in Fade with the photos of a sortie, for who is in it. */
export function ProjectRow({ project }: { project: string }) {
  const t = useWords();
  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-b py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm">{t("files.project")}</span>
        <span className="text-secondary text-xs">{t("files.projectHint")}</span>
      </div>
      <StudioLeavingButton
        href={`${FADE_SITE}/projects?shared=${project}`}
        label={t("files.openProject")}
        size="sm"
        variant="secondary"
      />
    </li>
  );
}
