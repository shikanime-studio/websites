import { useAtomValue } from "@effect/atom-react";
import { useTrouble } from "../../hooks/troubles/useTrouble";
import { useWatchWords } from "../../hooks/watch/useWatchWords";
import { useWords } from "../../i18n/messages";
import { watchAtom } from "../../lib/watch/watch-atoms";

/** Tells when new photos don't come in, whichever page is open. */
export function WatchStopped() {
  const t = useWords();
  const watch = useAtomValue(watchAtom);
  const words = useWatchWords();
  const what = watch._tag === "Stopped" ? words(watch) : null;
  useTrouble(
    what === null
      ? undefined
      : { id: "watch", label: t("problem.watch"), spot: "photos", what },
  );
  return null;
}
