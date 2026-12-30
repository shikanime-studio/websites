import { Slider } from "@astryxdesign/core/Slider";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useOwnKeys } from "../../hooks/presets/useOwnKeys";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { shownStrengthAtom } from "../../lib/presets/preset-atoms";

/** How much of its preset the photo has. */
export function PresetStrength() {
  const t = useWords();
  const amount = useAmount();
  const strength = useAtomValue(shownStrengthAtom);
  const act = useAtomSet(editActionAtom);
  const ownKeys = useOwnKeys("given");
  if (strength === null) return null;
  return (
    <div
      className="flex min-w-0 flex-1 touch-pan-y items-center gap-3"
      {...ownKeys}
    >
      <div className="min-w-0 flex-1">
        <Slider
          label={t("presets.strength")}
          isLabelHidden
          min={0}
          max={1}
          step={0.01}
          value={strength}
          valueDisplay="none"
          onChange={(strength: number) =>
            act({ _tag: "setPresetStrength", strength })
          }
        />
      </div>
      <span
        aria-hidden
        className="w-9 text-right font-mono text-xs tabular-nums"
      >
        {amount(strength)}
      </span>
    </div>
  );
}
