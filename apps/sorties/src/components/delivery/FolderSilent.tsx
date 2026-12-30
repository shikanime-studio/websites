import { Button } from "@astryxdesign/core/Button";
import { StudioPanel } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Transfert does not answer, or did not in time. */
export function FolderSilent({ onAgain }: { onAgain: () => void }) {
  const t = useWords();
  return (
    <StudioPanel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.silent")}</p>
      <div>
        <Button
          label={t("folder.again")}
          onClick={onAgain}
          variant="secondary"
        />
      </div>
    </StudioPanel>
  );
}
