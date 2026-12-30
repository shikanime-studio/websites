import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { usePeopleStatus } from "../../hooks/people/usePeopleStatus";
import { useWords } from "../../i18n/messages";
import { selectedPeopleAtom } from "../../lib/photos/gallery-atoms";
import { FindAgain } from "./FindAgain";

/** Why no face changes, if none does. Showing it makes Fade look for faces. */
export function FaceStatus() {
  const t = useWords();
  const status = usePeopleStatus(null);
  const people = AsyncResult.getOrElse(
    useAtomValue(selectedPeopleAtom),
    () => null,
  );
  const hasNoFace = people?.faces.length === 0;
  const message = status ?? (hasNoFace ? t("people.noFace") : null);
  if (message === null) return null;
  return (
    <>
      <Text type="supporting" role="status">
        {message}
      </Text>
      <FindAgain />
    </>
  );
}
