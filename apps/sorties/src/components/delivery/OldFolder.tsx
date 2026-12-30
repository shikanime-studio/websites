import { Button } from "@astryxdesign/core/Button";
import { projectPath } from "@shikanime-studio/vfs/drive";
import { useWords } from "../../i18n/messages";
import { TRANSFERT_SITE } from "../../lib/config";

/** The way to a folder from when sorties could have one. None is made now. */
export function OldFolder({ project }: { project: string }) {
  const t = useWords();
  return (
    <li className="border-border flex flex-wrap items-center justify-between gap-3 border-b py-3">
      <span className="text-sm">{t("files.folder")}</span>
      <Button
        href={`${TRANSFERT_SITE}${projectPath(project)}`}
        label={t("files.open")}
        rel="noopener"
        size="sm"
        target="_blank"
        variant="secondary"
      />
    </li>
  );
}
