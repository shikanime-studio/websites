import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh } from "@effect/atom-react";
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
    <div className="flex flex-col items-start gap-1">
      <Button
        label={t("trouble.restart")}
        onClick={() => {
          restart();
          toast({ body: t("trouble.restarted") });
        }}
        size="sm"
        variant="secondary"
      />
      <p className="text-xs text-secondary m-0">{t("trouble.restartWhy")}</p>
    </div>
  );
}
