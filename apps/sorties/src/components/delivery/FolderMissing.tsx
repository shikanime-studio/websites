import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { StudioPanel } from "@shikanime-studio/design";
import { useDropFolder } from "../../hooks/delivery/useDropFolder";
import { useWords } from "../../i18n/messages";
import { driveUrl } from "../../lib/delivery/folder-atoms";

/** For who made it: the others can't do anything about it. */
export function FolderMissing({ token }: { token: string }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isDropping, drop } = useDropFolder(token);
  return (
    <StudioPanel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.missing")}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          href={driveUrl}
          label={t("folder.goToTransfert")}
          rel="noopener"
          target="_blank"
          variant="primary"
        />
        <Button
          isLoading={isDropping}
          label={t("folder.drop")}
          {...onlineOnly}
          onClick={() => {
            void drop();
          }}
          variant="secondary"
        />
      </div>
    </StudioPanel>
  );
}
