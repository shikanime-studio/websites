import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";
import { engineRuntime } from "../../lib/photos/photo-engine";
import { remedyOf } from "../../lib/troubleshooting/signs";
import {
  restartedAtom,
  signsAtom,
} from "../../lib/troubleshooting/troubleshooting-atoms";

/**
 * Ends the worker that reads and draws photos, and starts another. What is on
 * screen is drawn again, with its edits, which the worker never kept. It stands
 * out while that is what helps.
 */
export function RestartEngine() {
  const t = useWords();
  const toast = useToast();
  const restart = useAtomRefresh(engineRuntime);
  const setRestarted = useAtomSet(restartedAtom);
  const helps = useAtomValue(signsAtom).some(
    (sign) => remedyOf(sign) === "restart",
  );
  return (
    <StudioSetting hint={t("trouble.restartWhy")} name={t("trouble.engine")}>
      <Button
        label={t("trouble.restart")}
        onClick={() => {
          setRestarted(Date.now());
          restart();
          toast({ body: t("trouble.restarted") });
        }}
        size="sm"
        variant={helps ? "primary" : "secondary"}
      />
    </StudioSetting>
  );
}
