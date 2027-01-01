import { useAtomValue } from "@effect/atom-react";
import { Cause } from "effect";
import { isFailure } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { whyPlain } from "../../lib/photos/draw-reason";
import { samplePhoto } from "../../lib/plugins/sample-photo";
import { triedOnAtom, untriedAtom } from "../../lib/plugins/tried-atoms";

/** Says which photo plugins are shown on, or why there are no pictures. */
export function TriedOn() {
  const t = useWords();
  const item = useAtomValue(triedOnAtom);
  const drawn = useAtomValue(untriedAtom(PAGE_POLICY.edge.card));
  // Its place is kept until the photo is known, or the list would move down.
  if (!item)
    return (
      <p className="studio-setting__hint invisible">
        {t("plugins.shownOnSample")}
      </p>
    );
  const words = isFailure(drawn)
    ? t(...whyPlain(Cause.squash(drawn.cause)))
    : item === samplePhoto
      ? t("plugins.shownOnSample")
      : t("plugins.shownOn", { name: item.name });
  return <p className="studio-setting__hint">{words}</p>;
}
