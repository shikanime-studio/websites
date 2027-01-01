import type { PeoplePart } from "@shikanime-studio/images/people";
import type { PeopleExtra } from "../../lib/people/people-atoms";
import { useAtomValue } from "@effect/atom-react";
import { HandParts } from "@shikanime-studio/images/people";
import { PeopleError } from "@shikanime-studio/people";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { handsOf } from "../../lib/people/people";
import { hasNoGpuAtom, selectedWith } from "../../lib/photos/gallery-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";

const Finding = {
  people: "people.finding",
  bodies: "people.findingBodies",
  hands: "people.findingHands",
} as const;

/**
 * Why there is nobody to change in the photo, or not this person, in words. It is
 * `null` when there is. Asking is what makes Fade look for them, and for their
 * bodies or hands if those are to change.
 */
export function usePeopleStatus(
  person: number | null,
  extra: PeopleExtra | null = null,
  /** What of them is to change, when that are hands. */
  parts: readonly PeoplePart[] = HandParts,
): string | null {
  const t = useWords();
  const isOn = useAtomValue(hasPeopleAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const result = useAtomValue(selectedWith(extra));
  const people = AsyncResult.getOrElse(result, () => null);
  const count = people?.count;
  if (!isOn) return t("people.off");
  if (hasNoGpu) return t("people.noGpu");
  if (AsyncResult.isFailure(result) && !result.waiting) {
    return Cause.squash(result.cause) instanceof PeopleError.ModelUnavailable
      ? t("people.noModel")
      : t("people.failed");
  }
  if (count === undefined) {
    return t(Finding[extra ?? "people"]);
  }
  if (count === 0) return t("people.none");
  if (person !== null && person >= count) {
    return t("people.gone", { number: person + 1 });
  }
  if (extra !== "hands" || !people) return null;
  const isThere = people.outlines.some(({ part }) => parts.includes(part));
  if (isThere) return null;
  return t(handsOf(people).length > 0 ? "people.noNail" : "people.noHand");
}
