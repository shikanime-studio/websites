import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { folderUrl, inFadeUrl } from "../../lib/delivery/folder-atoms";

/** The folder in the other apps: its photos in Fade, all of it in Transfert. */
export function FolderLinks({ project }: { project: string }) {
  const t = useWords();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        href={inFadeUrl(project)}
        label={t("folder.openInFade")}
        rel="noopener"
        target="_blank"
        variant="primary"
      />
      <Button
        href={folderUrl(project)}
        label={t("files.open")}
        rel="noopener"
        target="_blank"
        variant="secondary"
      />
    </div>
  );
}
