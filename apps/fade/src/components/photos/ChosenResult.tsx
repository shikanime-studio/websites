import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useEffect } from "react";
import { useWords } from "../../i18n/messages";
import {
  isChangingAllAtom,
  sharedResultAtom,
} from "../../lib/edits/together-atoms";
import { matchProgressAtom } from "../../lib/shoot/match-atoms";

/** What the last change did to the chosen photos, or that it goes on. */
export function ChosenResult() {
  const t = useWords();
  const isChanging = useAtomValue(isChangingAllAtom);
  const [result, setResult] = useAtom(sharedResultAtom);
  // It says nothing of the photos that are chosen next.
  useEffect(() => () => setResult(null), [setResult]);
  const matching = useAtomValue(matchProgressAtom);
  const said = matching
    ? t("match.matching", { ...matching })
    : isChanging
      ? t("chosen.changing")
      : result &&
        t(`chosen.${result.kind}`, { count: result.count, of: result.of });
  return (
    <div role="status" aria-label={t("chosen.result")}>
      {said && <Text type="supporting">{said}</Text>}
    </div>
  );
}
