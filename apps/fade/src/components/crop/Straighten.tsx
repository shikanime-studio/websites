import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { crop as plugin } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { autocropAtom, Finding } from "../../lib/crop/autocrop-atoms";
import { levelingAtom } from "../../lib/crop/framing-atoms";
import { Slider } from "../controls/Slider";

interface StraightenProps {
  value: number;
  onChange: (angle: number) => void;
}

/** How far the photo is turned, by hand or to where its lines are level. */
export function Straighten({ value, onChange }: StraightenProps) {
  const t = useWords();
  const modules = useModuleWords();
  const find = useAtomSet(autocropAtom);
  const state = useAtomValue(levelingAtom);
  const { angle } = plugin.params;
  const { min, max, step } = angle!;
  return (
    <div className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <Slider
          label={modules.param(plugin, "angle")}
          tool="crop"
          param="angle"
          {...{ min, max, step, value, onChange }}
          onDoubleClick={() => onChange(0)}
        />
      </div>
      <StudioActionButton
        state={state}
        label={t("crop.level")}
        tooltip={t("crop.level.how")}
        size="sm"
        variant="secondary"
        onClick={() => find(Finding.Level())}
      />
    </div>
  );
}
