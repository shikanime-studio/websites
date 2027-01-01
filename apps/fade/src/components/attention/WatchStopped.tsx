import { useAtomValue } from "@effect/atom-react";
import { useAttention } from "@shikanime-studio/foundation/attention";
import { useWatchWords } from "../../hooks/watch/useWatchWords";
import { watchAtom } from "../../lib/watch/watch-atoms";

/** Tells when new photos don't come in, whichever page is open. */
export function WatchStopped() {
  const watch = useAtomValue(watchAtom);
  const words = useWatchWords();
  const what = watch._tag === "Stopped" ? words(watch) : null;
  useAttention(what === null ? undefined : { id: "watch", what });
  return null;
}
