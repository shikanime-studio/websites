import type { OwnEffect } from "../../lib/effects/own-effects";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffectName } from "../../hooks/effects/useEffectName";
import { useWords } from "../../i18n/messages";
import {
  effectActionAtom,
  makeEffectAtom,
  troubleAtom,
} from "../../lib/effects/write-effects";
import { TroubleText } from "../effects/TroubleText";

/** Whether an effect is still being made, or why it can't be. */
export function EffectState({ effect }: { effect: OwnEffect }) {
  const t = useWords();
  const name = useEffectName()(effect);
  const trouble = useAtomValue(troubleAtom(effect.key));
  const { waiting } = useAtomValue(makeEffectAtom(effect.key));
  const dispatch = useAtomSet(effectActionAtom);
  const isStuck = !waiting && (trouble !== null || !effect.effect);
  return (
    <>
      <div role="status" className="text-secondary text-sm empty:hidden">
        {waiting
          ? t("plugins.adding")
          : trouble && <TroubleText trouble={trouble} />}
      </div>
      {isStuck && (
        <div>
          <Button
            label={t("plugins.retry", { name })}
            size="sm"
            variant="secondary"
            onClick={() => dispatch({ _tag: "retry", key: effect.key })}
          />
        </div>
      )}
    </>
  );
}
