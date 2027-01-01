import type { Watch as State } from "../../lib/watch/watch";
import { useWords } from "../../i18n/messages";
import { Watch } from "../../lib/watch/watch";
import { useWhy } from "../useWhy";

/** What to say of the folders that are watched, by how it is with them. */
export function useWatchWords(): (watch: State) => string | null {
  const t = useWords();
  const why = useWhy();
  return Watch.$match({
    Off: () => null,
    Watching: ({ count }) => (count === 0 ? null : t("watch.came", { count })),
    Stopped: ({ cause }) => why(cause, t("watch.stopped")),
  });
}
