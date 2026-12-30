import { useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import { isFailure } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { whyPlain } from "../../lib/photos/draw-reason";
import { samplePhoto } from "../../lib/plugins/sample-photo";
import {
  CardEdge,
  triedOnAtom,
  untriedAtom,
} from "../../lib/plugins/tried-atoms";

/** Says which photo plugins are shown on, or why there are no pictures. */
export function TriedOn() {
  const t = useWords();
  const item = useAtomValue(triedOnAtom);
  const drawn = useAtomValue(untriedAtom(CardEdge));
  if (!item) return null;
  const words = isFailure(drawn)
    ? t(...whyPlain(Cause.squash(drawn.cause)))
    : item === samplePhoto
      ? t("plugins.shownOnSample")
      : t("plugins.shownOn", { name: item.name });
  return <p className="studio-setting__hint">{words}</p>;
}
