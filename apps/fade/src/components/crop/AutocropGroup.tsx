import type { AutocropChoice } from "../../lib/crop/autocrop";
import type { Closeness } from "../../lib/crop/frame-people";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Interrupt } from "effect/reactivity/Atom";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import {
  autocropAtom,
  autocropProgressAtom,
  autocropTargetsAtom,
  wantedCropAtom,
} from "../../lib/crop/autocrop-atoms";
import { Closenesses } from "../../lib/crop/frame-people";
import { peopleFinderAtom } from "../../lib/plugins/plugin-atoms";
import { Needing } from "../attention/Needing";
import { AutocropResult } from "./AutocropResult";

/**
 * Lets Fade find the crop of a photo, or of all that are chosen: each by what is
 * in it, in the shape that is chosen above. It changes their step for the crop.
 */
export function AutocropGroup() {
  const t = useWords();
  const status = useId();
  const title = useId();
  const [wanted, setWanted] = useAtom(wantedCropAtom);
  const change = (some: Partial<AutocropChoice>) =>
    setWanted({ ...wanted, ...some });
  return (
    <div
      role="group"
      aria-labelledby={title}
      className="border-border flex flex-col gap-3 border-t pt-3 max-md:portrait:gap-4"
    >
      <h3 id={title} className="studio-label m-0">
        {t("autocrop")}
      </h3>
      <CloseSelector
        value={wanted.close}
        onChange={(close) => change({ close })}
      />
      <Switch
        label={t("autocrop.straighten")}
        value={wanted.straightens}
        onChange={(straightens) => change({ straightens })}
      />
      <CropKey status={status} />
      <div className="min-h-5" role="status" aria-label={t("autocrop.result")}>
        <HowFar id={status} />
        <AutocropResult />
      </div>
    </div>
  );
}

function CloseSelector({
  value,
  onChange,
}: {
  value: Closeness;
  onChange: (close: Closeness) => void;
}) {
  const t = useWords();
  const canFind = useAtomValue(peopleFinderAtom) !== null;
  const known = Closenesses.find((one) => one === value && canFind) ?? "all";
  return (
    <Selector
      label={t("autocrop.close")}
      size="sm"
      // Finding people is switched off in the settings.
      isDisabled={!canFind}
      options={Closenesses.map((one) => ({
        value: one,
        label: t(`autocrop.${one}`),
      }))}
      value={known}
      onChange={(next) =>
        onChange(Closenesses.find((one) => one === next) ?? "all")
      }
    />
  );
}

function CropKey({ status }: { status: string }) {
  const t = useWords();
  const crop = useAtomSet(autocropAtom);
  const isCropping = useAtomValue(autocropAtom).waiting;
  const count = useAtomValue(autocropTargetsAtom).length;
  if (isCropping) {
    return (
      <Button
        label={t("autocrop.stop")}
        size="sm"
        variant="secondary"
        aria-describedby={status}
        onClick={() => crop(Interrupt)}
      />
    );
  }
  return (
    <Needing of="edits">
      {(off) => (
        <Button
          label={t("autocrop.do", { count })}
          size="sm"
          variant="secondary"
          isDisabled={count === 0 || off.isDisabled === true}
          aria-describedby={off["aria-describedby"] ?? status}
          onClick={() => crop()}
        />
      )}
    </Needing>
  );
}

function HowFar({ id }: { id: string }) {
  const t = useWords();
  const progress = useAtomValue(autocropProgressAtom);
  return (
    <Text type="supporting" id={id}>
      {progress && t("autocrop.cropping", { ...progress })}
    </Text>
  );
}
