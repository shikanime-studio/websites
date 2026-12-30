import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import {
  acceptStarsAtom,
  chooseSuggestedAtom,
  givenStarsAtom,
  takeBackStarsAtom,
} from "../../lib/shoot/accept-atoms";
import { sortedShootAtom } from "../../lib/shoot/findings-atoms";
import { suggestedAtom, unratedStarsAtom } from "../../lib/shoot/suggest-atoms";

/** Which photos to edit first, and stars for those that have none. */
export function Suggestions() {
  const t = useWords();
  const isChecked = useAtomValue(sortedShootAtom) !== null;
  const suggested = useAtomValue(suggestedAtom).size;
  const unrated = useAtomValue(unratedStarsAtom).size;
  const given = useAtomValue(givenStarsAtom)?.size ?? 0;
  const choose = useAtomSet(chooseSuggestedAtom);
  const accept = useAtomSet(acceptStarsAtom);
  const takeBack = useAtomSet(takeBackStarsAtom);
  if (!isChecked) return null;
  return (
    <div role="group" aria-label={t("suggest")} className="flex flex-col gap-2">
      <Button
        isDisabled={suggested === 0}
        label={t("suggest.edit", { count: suggested })}
        onClick={() => choose()}
        size="sm"
        variant="primary"
      />
      {given > 0 ? (
        <Button
          key="back"
          label={t("suggest.takeBack", { count: given })}
          onClick={() => takeBack()}
          size="sm"
          variant="secondary"
        />
      ) : (
        <Button
          key="give"
          isDisabled={unrated === 0}
          label={t("suggest.stars", { count: unrated })}
          onClick={() => accept()}
          size="sm"
          variant="secondary"
        />
      )}
      <Text type="supporting">{t("suggest.how")}</Text>
    </div>
  );
}
