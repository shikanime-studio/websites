import { Button } from "@astryxdesign/core/Button";
import { useWords } from "../../i18n/messages";
import { allowUrl } from "../../lib/delivery/folder-atoms";
import { Panel } from "../pages/Panel";

/** Not signed in to Transfert, or it may not see their projects yet. */
export function FolderNotAllowed() {
  const t = useWords();
  return (
    <Panel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.allow")}</p>
      <div>
        <Button
          href={allowUrl(window.location.pathname)}
          label={t("folder.goToTransfert")}
          variant="secondary"
        />
      </div>
    </Panel>
  );
}
