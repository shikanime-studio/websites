import type { ToolModule } from "../../lib/plugins/modules";
import type { Tried } from "../../lib/plugins/tried";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { computes } from "../../lib/effects/undrawn-atoms";
import { shownValues, slidersOf } from "../../lib/plugins/tried";
import {
  triedEffectAtom,
  triedValuesAtom,
} from "../../lib/plugins/tried-atoms";
import { Needing } from "../attention/Needing";
import { Slider } from "../controls/Slider";

interface TrySlidersProps {
  /** The words are its own, where Fade comes with it. */
  tool?: ToolModule | undefined;
  tried: Tried;
}

/** What people write computes, and little of what Fade comes with. */
const isComputed = ({ _tag }: Tried, tool: ToolModule | undefined) =>
  _tag === "effect" || _tag === "own" || (tool ? computes(tool.plugin) : false);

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
  const all = (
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
  return isComputed(tried, tool) ? <Needing of="effects">{all}</Needing> : all;
}
