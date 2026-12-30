import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { usePeopleStatus } from "../../hooks/people/usePeopleStatus";
import { useWords } from "../../i18n/messages";
import {
  selectedBodiesAtom,
  selectedPeopleAtom,
} from "../../lib/photos/gallery-atoms";
import { FindAgain } from "./FindAgain";

const NoneOf = { faces: "people.noFace", bodies: "people.noBody" } as const;

/** Why nobody's shape changes, if so. Showing it makes Fade look for them. */
export function ShapeStatus({ of }: { of: keyof typeof NoneOf }) {
  const t = useWords();
  const withBodies = of === "bodies";
  const status = usePeopleStatus(null, withBodies);
  const people = AsyncResult.getOrElse(
    useAtomValue(withBodies ? selectedBodiesAtom : selectedPeopleAtom),
    () => null,
  );
  const message = status ?? (people?.[of].length === 0 ? t(NoneOf[of]) : null);
  if (message === null) return null;
  return (
    <>
      <Text type="supporting" role="status">
        {message}
      </Text>
      <FindAgain withBodies={withBodies} />
    </>
  );
}
