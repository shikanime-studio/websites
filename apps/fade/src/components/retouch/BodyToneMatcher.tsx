import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioActionButton } from "@shikanime-studio/design";
import { actionOfResult } from "@shikanime-studio/foundation/task";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";
import { usePeopleProblem } from "../../hooks/retouch/usePeopleProblem";
import { useWords } from "../../i18n/messages";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { toneBodiesAtom } from "../../lib/retouch/body-tone-atoms";
import { PeopleMessage } from "../people/PeopleMessage";

/** Gives the skin of a body the color of the face, for who pressed it to adjust. */
export function BodyToneMatcher() {
  const t = useWords();
  const item = useAtomValue(selectedItemAtom);
  const [result, match] = useAtom(toneBodiesAtom);
  const { problem, isReady } = usePeopleProblem(result);
  const status = useId();
  const last = AsyncResult.getOrElse(result, () => null);
  const said =
    last && last.item === item?.key
      ? t("bodyTone.done", { count: last.count })
      : "";
  return (
    <div className="flex flex-col gap-2">
      <div>
        <StudioActionButton
          state={actionOfResult(result)}
          label={t("bodyTone")}
          size="sm"
          variant="secondary"
          isDisabled={!isReady}
          aria-describedby={status}
          onClick={() => match()}
        />
      </div>
      <PeopleMessage id={status} message={problem ?? said} />
    </div>
  );
}
