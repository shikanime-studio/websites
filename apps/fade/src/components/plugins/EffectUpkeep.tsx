import type { ListedEffect } from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../../lib/effects/own-effects";
import type { EffectModule } from "../../lib/plugins/modules";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomMount, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useState } from "react";
import { useEffectName } from "../../hooks/effects/useEffectName";
import { useWords } from "../../i18n/messages";
import {
  driveEffectsAtom,
  effectsInDriveAtom,
} from "../../lib/drive/drive-effects-atoms";
import { isRewritten } from "../../lib/effects/own-effects";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { updateFor } from "../../lib/plugins/marketplace";
import { DeleteEffect } from "../effects/DeleteEffect";

/** Updating and deleting an effect, and choosing between two versions of it. */
export function EffectUpkeep({ module }: { module: EffectModule }) {
  const { effect, listed } = module;
  const update = updateFor(effect, listed ? [listed] : []);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {update && <UpdatePlugin effect={effect} listed={update} />}
        <DeleteEffect effect={effect} />
      </div>
      <OtherVersion effect={effect} />
    </>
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

/** What another device made of it, which waits until someone chooses. */
function OtherVersion({ effect }: { effect: OwnEffect }) {
  const t = useWords();
  const name = useEffectName()(effect);
  useAtomMount(driveEffectsAtom);
  const change = useAtomValue(effectsInDriveAtom).changes.get(effect.key);
  const dispatch = useAtomSet(effectActionAtom);
  if (!change) return null;
  const { theirs, isBoth } = change;
  const { key, source } = theirs;
  return (
    <div className="flex flex-col gap-2">
      <p className="studio-setting__hint">
        {t(isBoth ? "plugins.driveBoth" : "plugins.driveNewer", { name })}{" "}
        {t("plugins.driveKeepWhy")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          label={t("plugins.driveTake", { name })}
          size="sm"
          variant="secondary"
          onClick={() => dispatch({ _tag: "take", theirs })}
        />
        <Button
          label={t("plugins.driveKeep", { name })}
          size="sm"
          variant="ghost"
          onClick={() => dispatch({ _tag: "seen", key, source })}
        />
      </div>
    </div>
  );
}
