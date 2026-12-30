import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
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

/** Finds what there is to heal on skin, to be checked by who pressed it. */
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
    return last && last.item === item?.key
      ? t("retouch.found", { count: last.count })
      : t("retouch.findHow");
  };

  return (
    <div className="flex flex-col gap-2">
      <Button
        label={t("retouch.find")}
        size="sm"
        variant="secondary"
        isDisabled={!isOn || hasNoGpu}
        isLoading={result.waiting}
        aria-describedby={status}
        onClick={() => cover(sensitivity)}
      />
      <Text type="supporting" id={status} role="status">
        {said()}
      </Text>
      <Slider
        label={t("retouch.sensitivity")}
        min={0}
        max={1}
        step={0.05}
        value={sensitivity}
        onChange={setSensitivity}
      />
    </div>
  );
}
