import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { actionOfResult } from "@shikanime-studio/foundation/task";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { usePeopleProblem } from "../../hooks/retouch/usePeopleProblem";
import { useWords } from "../../i18n/messages";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import {
  removalsAtom,
  removeBystandersAtom,
} from "../../lib/retouch/removal-atoms";
import { PeopleMessage } from "../people/PeopleMessage";

/** Takes everyone out of the photo who is only in its background. */
export function BystanderRemover() {
  const t = useWords();
  const item = useAtomValue(selectedItemAtom);
  const removals = useAtomValue(removalsAtom);
  const [result, remove] = useAtom(removeBystandersAtom);
  const { problem, isReady } = usePeopleProblem(result);
  const status = useId();

  const said = () => {
    // What is said of removing is with the brush that does it by hand.
    if (removals.length > 0) return "";
    if (problem) return problem;
    const last = AsyncResult.getOrElse(result, () => null);
    return last && last.item === item?.key
      ? t("retouch.removedPeople", { count: last.count })
      : "";
  };

  return (
    <div className="flex flex-col gap-2">
      <div>
        <StudioActionButton
          state={actionOfResult(result)}
          label={t("retouch.bystanders")}
          size="sm"
          variant="secondary"
          isDisabled={!isReady}
          aria-describedby={status}
          onClick={() => remove()}
        />
      </div>
      <div className="min-h-5">
        <PeopleMessage id={status} message={said()} />
      </div>
    </div>
  );
}
