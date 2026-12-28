import type { ColorRange } from "@shikanime-studio/images";
import { Switch } from "@astryxdesign/core/Switch";
import { useAtomSet } from "@effect/atom-react";
import { everyColor } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { pickModeAtom } from "../../lib/edits/edits-atoms";
import { RangeSettings } from "./RangeSettings";

/** Which colors of the photo a step is for. */
export function RangeControls({
  range,
  onChange,
}: {
  range: ColorRange | undefined;
  onChange: (range: ColorRange | null) => void;
}) {
  const t = useWords();
  const setMode = useAtomSet(pickModeAtom);
  return (
    <>
      <Switch
        label={t("range.only")}
        value={range !== undefined}
        onChange={(isOn) => {
          onChange(isOn ? everyColor : null);
          setMode(isOn ? "replace" : null);
        }}
      />
      {range && <RangeSettings range={range} onChange={onChange} />}
    </>
  );
}
