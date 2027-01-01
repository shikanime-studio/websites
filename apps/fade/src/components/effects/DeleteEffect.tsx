import type { OwnEffect } from "../../lib/effects/own-effects";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useEffectName } from "../../hooks/effects/useEffectName";
import { useDeleteWhy } from "../../hooks/plugins/useDeleteWhy";
import { useWords } from "../../i18n/messages";
import { effectActionAtom } from "../../lib/effects/write-effects";

/** Deletes an effect that someone added, once they are sure. */
export function DeleteEffect({ effect }: { effect: OwnEffect }) {
  const t = useWords();
  const name = useEffectName()(effect);
  const dispatch = useAtomSet(effectActionAtom);
  const why = useDeleteWhy(effect.key);
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <StudioIconButton
        icon={<Trash2 className="h-4 w-4" />}
        label={t("effects.delete", { name })}
        size="sm"
        variant="ghost"
        onClick={() => setIsAsking(true)}
      />
      <AlertDialog
        actionLabel={t("effects.delete", { name })}
        description={why(t("effects.deleteWhy"))}
        isOpen={isAsking}
        onAction={() => dispatch({ _tag: "remove", key: effect.key })}
        onOpenChange={setIsAsking}
        title={t("effects.deleteTitle", { name })}
      />
    </>
  );
}
