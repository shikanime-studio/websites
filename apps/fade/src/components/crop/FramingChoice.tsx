import type { Closeness } from "../../lib/crop/frame-people";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  autocropAtom,
  Finding,
  wantedCropAtom,
} from "../../lib/crop/autocrop-atoms";
import { Closenesses } from "../../lib/crop/frame-people";
import { framingAtom, shapeAtom } from "../../lib/crop/framing-atoms";
import { peopleFinderAtom } from "../../lib/plugins/plugin-atoms";

/** How close the crop is to the people in the photo, or in all chosen ones. */
export function FramingChoice() {
  const t = useWords();
  const canFind = useAtomValue(peopleFinderAtom) !== null;
  const framing = useAtomValue(framingAtom);
  const shape = useAtomValue(shapeAtom);
  const wanted = useAtomValue(wantedCropAtom);
  const want = useAtomSet(wantedCropAtom);
  const find = useAtomSet(autocropAtom);
  const choose = (close: Closeness) => {
    want({ ...wanted, close });
    find(Finding.Frame({ close, shape }));
  };
  return (
    <Selector
      label={t("crop.framing")}
      size="sm"
      // What is cropped can still go back to the whole photo.
      isDisabled={!canFind && framing === "all"}
      disabledMessage={t("people.off")}
      options={[
        ...Closenesses.map((value) => ({
          ...{ value, label: t(`crop.framing.${value}`) },
          disabled: value !== "all" && !canFind,
        })),
        ...(framing === "custom"
          ? [{ value: framing, label: t("crop.framing.custom") }]
          : []),
      ]}
      value={framing}
      onChange={(next) => {
        const close = Closenesses.find((one) => one === next);
        if (close) choose(close);
      }}
    />
  );
}
