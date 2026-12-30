import { useAtomValue } from "@effect/atom-react";
import { PeopleError } from "@shikanime-studio/people";
import { Cause } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import {
  hasNoGpuAtom,
  selectedBodiesAtom,
  selectedPeopleAtom,
} from "../../lib/photos/gallery-atoms";
import { hasPeopleAtom } from "../../lib/plugins/plugin-atoms";

/**
 * Why there is nobody to change in the photo, or not this person, in words. It is
 * `null` when there is. Asking is what makes Fade look for them, and for their
 * bodies if those are to change.
 */
export function usePeopleStatus(
  person: number | null,
  withBodies = false,
): string | null {
  const t = useWords();
  const isOn = useAtomValue(hasPeopleAtom);
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const result = useAtomValue(
    withBodies ? selectedBodiesAtom : selectedPeopleAtom,
  );
  const count = AsyncResult.getOrElse(result, () => null)?.count;
  if (!isOn) return t("people.off");
  if (hasNoGpu) return t("people.noGpu");
  if (AsyncResult.isFailure(result) && !result.waiting) {
    return Cause.squash(result.cause) instanceof PeopleError.ModelUnavailable
      ? t("people.noModel")
      : t("people.failed");
  }
  if (count === undefined) {
    return t(withBodies ? "people.findingBodies" : "people.finding");
  }
  if (count === 0) return t("people.none");
  if (person !== null && person >= count) {
    return t("people.gone", { number: person + 1 });
  }
  return null;
}
