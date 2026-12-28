import { Button } from "@astryxdesign/core/Button";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { foundPeopleAtom } from "../../lib/people/people-atoms";
import {
  selectedItemAtom,
  selectedPeopleAtom,
} from "../../lib/photos/gallery-atoms";

/** Looks for the people in the photo once more, after it failed. */
export function FindAgain() {
  const item = useAtomValue(selectedItemAtom);
  const result = useAtomValue(selectedPeopleAtom);
  if (!item || !AsyncResult.isFailure(result)) return null;
  return <AgainButton key={item.key} item={item} isBusy={result.waiting} />;
}

function AgainButton({
  item,
  isBusy,
}: {
  item: Parameters<typeof foundPeopleAtom>[0];
  isBusy: boolean;
}) {
  const t = useWords();
  const again = useAtomRefresh(foundPeopleAtom(item));
  return (
    <Button
      label={t("people.again")}
      isLoading={isBusy}
      size="sm"
      variant="secondary"
      onClick={again}
    />
  );
}
