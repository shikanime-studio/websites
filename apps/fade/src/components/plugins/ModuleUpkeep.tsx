import type { Module, PresetModule } from "../../lib/plugins/modules";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useDeleteWhy } from "../../hooks/plugins/useDeleteWhy";
import { useWords } from "../../i18n/messages";
import { presetUpdateFor } from "../../lib/plugins/marketplace";
import { keyOf } from "../../lib/plugins/modules";
import { presetsAtom } from "../../lib/presets/presets";
import { ActionUpkeep } from "../actions/ActionUpkeep";
import { DeleteLive } from "../live/DeleteLive";
import { EffectUpkeep } from "./EffectUpkeep";

/** Updating and deleting what someone added. */
export function ModuleUpkeep({ module }: { module: Module }) {
  if (module._tag === "effect") return <EffectUpkeep module={module} />;
  if (module._tag === "action") return <ActionUpkeep module={module} />;
  if (module._tag === "live") return <DeleteLive live={module.live} />;
  if (module._tag !== "preset" || module.preset.origin === undefined) {
    return null;
  }
  return <PresetUpkeep module={module} />;
}

function PresetUpkeep({ module }: { module: PresetModule }) {
  const t = useWords();
  const change = useAtomSet(presetsAtom);
  const [isAsking, setIsAsking] = useState(false);
  const why = useDeleteWhy(keyOf(module));
  const { preset, listed } = module;
  const { id, name } = preset;
  const update = presetUpdateFor(preset, listed ? [listed] : []);
  return (
    <div className="flex flex-wrap gap-2">
      {update && (
        <Button
          label={t("plugins.update", { name })}
          size="sm"
          variant="secondary"
          onClick={() => change({ _tag: "install", preset: update })}
        />
      )}
      <Button
        label={t("plugins.deletePreset", { name })}
        size="sm"
        variant="ghost"
        onClick={() => setIsAsking(true)}
      />
      <AlertDialog
        actionLabel={t("plugins.deletePreset", { name })}
        description={why(t("plugins.deletePresetWhy"))}
        isOpen={isAsking}
        onAction={() => change({ _tag: "delete", id })}
        onOpenChange={setIsAsking}
        title={t("plugins.deletePresetTitle", { name })}
      />
    </div>
  );
}
