import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { PeopleError } from "@shikanime-studio/people";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { hasNoGpuAtom, selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";
import {
  coverBlemishesAtom,
  sensitivityAtom,
} from "../../lib/retouch/blemish-atoms";
import { Slider } from "../controls/Slider";
import { PeopleMessage } from "../people/PeopleMessage";

const Finders = [
  { on: "skin", label: "retouch.find", found: "retouch.found" },
  { on: "clothes", label: "retouch.findLint", found: "retouch.foundLint" },
] as const;

/** Finds what there is to heal on skin and clothes, for who pressed it to check. */
export function BlemishFinder() {
  const t = useWords();
  const isOn = useAtomValue(hasPeopleAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const item = useAtomValue(selectedItemAtom);
  const [sensitivity, setSensitivity] = useAtom(sensitivityAtom);
  const [result, cover] = useAtom(coverBlemishesAtom);
  const status = useId();

  const said = () => {
    if (!isOn) return t("people.off");
    if (hasNoGpu) return t("people.noGpu");
    if (result.waiting) return t("people.finding");
    if (AsyncResult.isFailure(result)) {
      return Cause.squash(result.cause) instanceof PeopleError.ModelUnavailable
        ? t("people.noModel")
        : t("people.failed");
    }
    const last = AsyncResult.getOrElse(result, () => null);
    const finder = Finders.find(({ on }) => on === last?.on);
    return last && finder && last.item === item?.key
      ? t(finder.found, { count: last.count })
      : "";
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {Finders.map(({ on, label }) => (
          <Button
            key={on}
            label={t(label)}
            size="sm"
            variant="secondary"
            isDisabled={!isOn || hasNoGpu || result.waiting}
            aria-describedby={status}
            onClick={() => cover(on)}
          />
        ))}
      </div>
      <Slider
        label={t("retouch.sensitivity")}
        min={0}
        max={1}
        step={0.05}
        value={sensitivity}
        onChange={setSensitivity}
      />
      <div className="min-h-5">
        <PeopleMessage id={status} message={said()} />
      </div>
    </div>
  );
}
