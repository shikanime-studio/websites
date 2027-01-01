import type { Blemish } from "@shikanime-studio/people";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { actionOfResult } from "@shikanime-studio/foundation/task";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId, useState } from "react";
import { usePeopleProblem } from "../../hooks/retouch/usePeopleProblem";
import { useWords } from "../../i18n/messages";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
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

/** How the last search went, or why there can't be one. */
function useSaid() {
  const t = useWords();
  const item = useAtomValue(selectedItemAtom);
  const result = useAtomValue(coverBlemishesAtom);
  const { problem } = usePeopleProblem(result);
  if (problem) return problem;
  const last = AsyncResult.getOrElse(result, () => null);
  const finder = Finders.find(({ on }) => on === last?.on);
  return last && finder && last.item === item?.key
    ? t(finder.found, { count: last.count })
    : "";
}

/** Finds what there is to heal on skin and clothes, for who pressed it to check. */
export function BlemishFinder() {
  const t = useWords();
  const [sensitivity, setSensitivity] = useAtom(sensitivityAtom);
  const status = useId();
  const said = useSaid();
  return (
    <div className="flex flex-col gap-2">
      <FindKeys status={status} />
      <Slider
        label={t("retouch.sensitivity")}
        min={0}
        max={1}
        step={0.05}
        value={sensitivity}
        onChange={setSensitivity}
      />
      <div className="min-h-5">
        <PeopleMessage id={status} message={said} />
      </div>
    </div>
  );
}

function FindKeys({ status }: { status: string }) {
  const t = useWords();
  const [result, cover] = useAtom(coverBlemishesAtom);
  const [pressed, setPressed] = useState<Blemish.On | null>(null);
  const { isReady } = usePeopleProblem(result);
  return (
    <div className="flex flex-wrap gap-2">
      {Finders.map(({ on, label }) => (
        <StudioActionButton
          key={on}
          state={on === pressed ? actionOfResult(result) : "rest"}
          label={t(label)}
          size="sm"
          variant="secondary"
          isDisabled={!isReady}
          aria-describedby={status}
          onClick={() => {
            setPressed(on);
            cover(on);
          }}
        />
      ))}
    </div>
  );
}
