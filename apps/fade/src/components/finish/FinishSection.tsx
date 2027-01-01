import type { Finish } from "../../lib/finish/finish";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomMount, useAtomValue } from "@effect/atom-react";
import { Interrupt } from "effect/reactivity/Atom";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { isIdle } from "../../lib/finish/finish";
import {
  finishAtom,
  finishProgressAtom,
  finishTargetsAtom,
  wantedFinishAtom,
} from "../../lib/finish/finish-atoms";
import { toolIcon } from "../../lib/icons";
import { rememberShootAtom } from "../../lib/shoot/findings-atoms";
import { Needing } from "../attention/Needing";
import { CollapsibleSection } from "../controls/CollapsibleSection";
import { FinishResult } from "./FinishResult";
import { PresetSelector } from "./PresetSelector";
import { WatchSwitch } from "./WatchSwitch";

/** Does all that a shoot needs in one go, as far as it is switched on. */
export function FinishSection() {
  const t = useWords();
  const status = useId();
  useAtomMount(rememberShootAtom);
  return (
    <CollapsibleSection
      title={t("finish")}
      id="sidebarSectionCollapsedFinish"
      icon={toolIcon("finish")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        <Parts />
        <FinishKey status={status} />
        <div className="min-h-5" role="status" aria-label={t("finish.result")}>
          <HowFar id={status} />
          <FinishResult />
        </div>
        <WatchSwitch />
      </div>
    </CollapsibleSection>
  );
}

/** What is done, from top to bottom. */
function Parts() {
  const t = useWords();
  const [wanted, setWanted] = useAtom(wantedFinishAtom);
  const isDisabled = useAtomValue(finishAtom).waiting;
  const change = (some: Partial<Finish>) => setWanted({ ...wanted, ...some });
  return (
    <>
      <Switch
        label={t("finish.best")}
        isDisabled={isDisabled}
        value={wanted.keepsBest}
        onChange={(keepsBest) => change({ keepsBest })}
      />
      <PresetSelector
        isDisabled={isDisabled}
        value={wanted.preset}
        onChange={(preset) => change({ preset })}
      />
      <Switch
        label={t("finish.crop")}
        isDisabled={isDisabled}
        value={wanted.crops}
        onChange={(crops) => change({ crops })}
      />
      <Switch
        label={t("finish.match")}
        isDisabled={isDisabled}
        value={wanted.matches}
        onChange={(matches) => change({ matches })}
      />
      <Switch
        label={t("finish.export")}
        isDisabled={isDisabled}
        value={wanted.exports}
        onChange={(exports) => change({ exports })}
      />
    </>
  );
}

/** One key that starts and stops, so that who pressed it stays on it. */
function FinishKey({ status }: { status: string }) {
  const t = useWords();
  const [{ waiting }, finish] = useAtom(finishAtom);
  const count = useAtomValue(finishTargetsAtom).length;
  const isOff = isIdle(useAtomValue(wantedFinishAtom)) || count === 0;
  return (
    <Needing of="edits">
      {(off) => (
        <Button
          label={waiting ? t("finish.stop") : t("finish.do", { count })}
          size="sm"
          variant="secondary"
          isDisabled={!waiting && (isOff || off.isDisabled === true)}
          aria-describedby={off["aria-describedby"] ?? status}
          onClick={() => (waiting ? finish(Interrupt) : finish())}
        />
      )}
    </Needing>
  );
}

function HowFar({ id }: { id: string }) {
  const t = useWords();
  const progress = useAtomValue(finishProgressAtom);
  const isOff = isIdle(useAtomValue(wantedFinishAtom));
  const said = () => {
    if (!progress) return isOff ? t("finish.nothing") : null;
    const { part, at, of } = progress;
    return t(`finish.${part}.at`, { at, of });
  };
  return (
    <Text type="supporting" id={id}>
      {said()}
    </Text>
  );
}
