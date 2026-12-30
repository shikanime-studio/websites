import { Button } from "@astryxdesign/core/Button";
import { StudioPanel } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { allowUrl } from "../../lib/delivery/folder-atoms";

/** Not signed in to Transfert, or it may not see their projects yet. */
export function FolderNotAllowed() {
  const t = useWords();
  return (
    <StudioPanel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.allow")}</p>
      <div>
        <Button
          href={allowUrl(window.location.pathname)}
          label={t("folder.goToTransfert")}
          variant="secondary"
        />
      </div>
    </StudioPanel>
  );
}
