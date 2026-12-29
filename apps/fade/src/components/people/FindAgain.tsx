import { Button } from "@astryxdesign/core/Button";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  foundBodiesAtom,
  foundPeopleAtom,
} from "../../lib/people/people-atoms";
import {
  selectedBodiesAtom,
  selectedItemAtom,
  selectedPeopleAtom,
} from "../../lib/photos/gallery-atoms";

type Found = ReturnType<typeof foundPeopleAtom>;

/** Looks for the people in the photo once more, after it failed. */
export function FindAgain({ withBodies = false }: { withBodies?: boolean }) {
  const item = useAtomValue(selectedItemAtom);
  const people = useAtomValue(selectedPeopleAtom);
  const bodies = useAtomValue(
    withBodies ? selectedBodiesAtom : selectedPeopleAtom,
  );
  if (!item || !AsyncResult.isFailure(bodies)) return null;
  // Bodies are looked for again by themselves once the people are found.
  const failed = AsyncResult.isFailure(people)
    ? foundPeopleAtom(item)
    : foundBodiesAtom(item);
  return <AgainButton key={item.key} found={failed} isBusy={bodies.waiting} />;
}

function AgainButton({ found, isBusy }: { found: Found; isBusy: boolean }) {
  const t = useWords();
  const again = useAtomRefresh(found);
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
