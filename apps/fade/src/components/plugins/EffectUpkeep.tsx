import type { ListedEffect } from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../../lib/effects/own-effects";
import type { EffectModule } from "../../lib/plugins/modules";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useEffectName } from "../../hooks/effects/useEffectName";
import { useWords } from "../../i18n/messages";
import { isRewritten } from "../../lib/effects/own-effects";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { updateFor } from "../../lib/plugins/marketplace";
import { DeleteEffect } from "../effects/DeleteEffect";

/** Updating and deleting an effect. */
export function EffectUpkeep({ module }: { module: EffectModule }) {
  const { effect, listed } = module;
  const update = updateFor(effect, listed ? [listed] : []);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {update && <UpdatePlugin effect={effect} listed={update} />}
      <DeleteEffect effect={effect} />
    </div>
  );
}

function UpdatePlugin({
  effect,
  listed,
}: {
  effect: OwnEffect;
  listed: ListedEffect;
}) {
  const t = useWords();
  const name = useEffectName()(effect);
  const dispatch = useAtomSet(effectActionAtom);
  const [isAsking, setIsAsking] = useState(false);
  const update = () => dispatch({ _tag: "update", key: effect.key, listed });
  return (
    <div>
      <Button
        label={t("plugins.update", { name })}
        size="sm"
        variant="secondary"
        onClick={() => (isRewritten(effect) ? setIsAsking(true) : update())}
      />
      <AlertDialog
        actionLabel={t("plugins.update", { name })}
        description={t("plugins.updateWhy")}
        isOpen={isAsking}
        onAction={update}
        onOpenChange={setIsAsking}
        title={t("plugins.updateTitle", { name })}
      />
    </div>
  );
}
