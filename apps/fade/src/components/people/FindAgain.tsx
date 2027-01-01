import type { PeopleExtra } from "../../lib/people/people-atoms";
import { Button } from "@astryxdesign/core/Button";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  foundBodiesAtom,
  foundHandsAtom,
  foundPeopleAtom,
} from "../../lib/people/people-atoms";
import {
  selectedItemAtom,
  selectedPeopleAtom,
  selectedWith,
} from "../../lib/photos/gallery-atoms";

type Found = ReturnType<typeof foundPeopleAtom>;

const FoundWith = { bodies: foundBodiesAtom, hands: foundHandsAtom } as const;

/** Looks for the people in the photo once more, after it failed. */
export function FindAgain({ extra = null }: { extra?: PeopleExtra | null }) {
  const item = useAtomValue(selectedItemAtom);
  const people = useAtomValue(selectedPeopleAtom);
  const more = useAtomValue(selectedWith(extra));
  if (!item || !AsyncResult.isFailure(more)) return null;
  // More of them is looked for again by itself once the people are found.
  const failed =
    AsyncResult.isFailure(people) || extra === null
      ? foundPeopleAtom(item)
      : FoundWith[extra](item);
  return <AgainButton key={item.key} found={failed} isBusy={more.waiting} />;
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
