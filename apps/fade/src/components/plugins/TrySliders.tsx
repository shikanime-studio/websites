import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { shownValues, slidersOf } from "../../lib/plugins/tried";
import {
  triedEffectAtom,
  triedValuesAtom,
} from "../../lib/plugins/tried-atoms";
import { Slider } from "../controls/Slider";

/** The sliders of a plugin that nobody added yet. */
export function TrySliders({ listed }: { listed: ListedPlugin }) {
  const t = useWords();
  const effect = getOrElse(useAtomValue(triedEffectAtom(listed)), () => null);
  const [values, move] = useAtom(triedValuesAtom(listed));
  const sliders = slidersOf(listed, effect);
  const start = shownValues(listed, sliders);
  return (
    <div className="flex flex-col gap-2 empty:hidden">
      {Object.entries(sliders).map(([name, { label, min, max, step }]) => (
        <Slider
          key={name}
          {...{ min, max, step }}
          label={listed._tag === "preset" ? t("plugins.strength") : label}
          value={values[name] ?? min}
          onChange={(value) => move({ [name]: value })}
          onDoubleClick={() => move({ [name]: start[name] ?? min })}
        />
      ))}
    </div>
  );
}
