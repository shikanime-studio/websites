import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";
import { engineRuntime } from "../../lib/photos/photo-engine";

/**
 * Ends the worker that reads and draws photos, and starts another. What is on
 * screen is drawn again, with its edits, which the worker never kept.
 */
export function RestartEngine() {
  const t = useWords();
  const toast = useToast();
  const restart = useAtomRefresh(engineRuntime);
  return (
    <StudioSetting hint={t("trouble.restartWhy")} name={t("trouble.engine")}>
      <Button
        label={t("trouble.restart")}
        onClick={() => {
          restart();
          toast({ body: t("trouble.restarted") });
        }}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}
