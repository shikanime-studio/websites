import type { ActionModule } from "../../lib/plugins/modules";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useInstallAction } from "../../hooks/actions/useInstallAction";
import { useWords } from "../../i18n/messages";
import { ownActionsAtom } from "../../lib/actions/own-actions";
import { actionUpdateFor } from "../../lib/plugins/marketplace";

/** Updating and deleting an action. What it changed stays, so nobody is asked. */
export function ActionUpkeep({ module }: { module: ActionModule }) {
  const t = useWords();
  const { action, listed } = module;
  const name = listed?.name ?? action.declaration.label;
  const update = actionUpdateFor(action, listed);
  const { install, isInstalling } = useInstallAction();
  const forget = useAtomSet(ownActionsAtom);
  return (
    <div className="flex flex-wrap gap-2">
      {update && (
        <Button
          isLoading={isInstalling}
          label={t("plugins.update", { name })}
          size="sm"
          variant="secondary"
          onClick={() => void install(update)}
        />
      )}
      <Button
        label={t("plugins.deletePreset", { name })}
        size="sm"
        variant="ghost"
        onClick={() => forget(action.id)}
      />
    </div>
  );
}
