import { Button } from "@astryxdesign/core/Button";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useMakeFolder } from "../../hooks/delivery/useMakeFolder";
import { useWords } from "../../i18n/messages";
import { Connect } from "./Connect";

/** Offers a folder that stays, once Sorties may make projects. */
export function MakeFolder({
  isConnected,
  token,
}: {
  isConnected: boolean;
  token: string;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isMaking, isRefused, make } = useMakeFolder(token);
  return (
    <div className="border-border border-t pt-4">
      {isConnected && !isRefused ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-secondary text-sm">{t("folder.makeHint")}</p>
          <Button
            isLoading={isMaking}
            label={t("folder.make")}
            {...onlineOnly}
            onClick={() => {
              void make();
            }}
            variant="secondary"
          />
        </div>
      ) : (
        <Connect
          access="project-making"
          hint={t("folder.connectHint")}
          label={t("folder.connect")}
        />
      )}
    </div>
  );
}
