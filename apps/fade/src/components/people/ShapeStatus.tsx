import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { usePeopleStatus } from "../../hooks/people/usePeopleStatus";
import { useWords } from "../../i18n/messages";
import { selectedWith } from "../../lib/photos/gallery-atoms";
import { FindAgain } from "./FindAgain";
import { PeopleMessage } from "./PeopleMessage";

const NoneOf = { faces: "people.noFace", bodies: "people.noBody" } as const;

/** Why nobody's shape changes, if so. Showing it makes Fade look for them. */
export function ShapeStatus({ of }: { of: keyof typeof NoneOf }) {
  const t = useWords();
  const extra = of === "bodies" ? of : null;
  const status = usePeopleStatus(null, extra);
  const people = AsyncResult.getOrElse(
    useAtomValue(selectedWith(extra)),
    () => null,
  );
  const message = status ?? (people?.[of].length === 0 ? t(NoneOf[of]) : null);
  if (message === null) return null;
  return (
    <>
      <PeopleMessage message={message} />
      <FindAgain extra={extra} />
    </>
  );
}
