import { Slider } from "@astryxdesign/core/Slider";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { givenPresetAtom } from "../../lib/presets/preset-atoms";

/** How much of its preset the photo has. */
export function PresetStrength() {
  const t = useWords();
  const amount = useAmount();
  const given = useAtomValue(givenPresetAtom);
  const act = useAtomSet(editActionAtom);
  if (!given) return null;
  const { strength } = given;
  return (
    <div className="flex min-w-0 flex-1 touch-pan-y items-center gap-3">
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
