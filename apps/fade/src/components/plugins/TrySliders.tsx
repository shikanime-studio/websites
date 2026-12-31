import type { ToolModule } from "../../lib/plugins/modules";
import type { Tried } from "../../lib/plugins/tried";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { shownValues, slidersOf } from "../../lib/plugins/tried";
import {
  triedEffectAtom,
  triedValuesAtom,
} from "../../lib/plugins/tried-atoms";
import { Slider } from "../controls/Slider";

interface TrySlidersProps {
  /** The words are its own, where Fade comes with it. */
  tool?: ToolModule | undefined;
  tried: Tried;
}

/** The sliders of a module, which here change only the picture of it. */
export function TrySliders({ tool, tried }: TrySlidersProps) {
  const t = useWords();
  const words = useModuleWords();
  const effect = getOrElse(useAtomValue(triedEffectAtom(tried)), () => null);
  const [values, move] = useAtom(triedValuesAtom(tried));
  const sliders = slidersOf(tried, effect);
  const start = shownValues(tried, sliders);
  const labelOf = (name: string, own: string): string => {
    if (tried._tag === "preset") return t("plugins.strength");
    return tool ? words.param(tool.plugin, name) : own;
  };
  return (
    <div className="flex flex-col gap-2 empty:hidden">
      {Object.entries(sliders).map(([name, { label, min, max, step }]) => (
        <Slider
          key={name}
          {...{ min, max, step }}
          label={labelOf(name, label)}
          value={values[name] ?? min}
          onChange={(value) => move({ [name]: value })}
          onDoubleClick={() => move({ [name]: start[name] ?? min })}
        />
      ))}
    </div>
  );
}
