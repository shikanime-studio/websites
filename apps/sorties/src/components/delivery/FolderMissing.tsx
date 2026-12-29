import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useDropFolder } from "../../hooks/delivery/useDropFolder";
import { useWords } from "../../i18n/messages";
import { Panel } from "../pages/Panel";

/** For who made it: the others can't do anything about it. */
export function FolderMissing({ token }: { token: string }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isDropping, drop } = useDropFolder(token);
  return (
    <Panel label={t("files.title")}>
      <p className="text-secondary text-sm">{t("folder.missing")}</p>
      <div>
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
    </Panel>
  );
}
