import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWatchWords } from "../../hooks/watch/useWatchWords";
import { useWords } from "../../i18n/messages";
import {
  isWatchingAtom,
  openFoldersAtom,
  watchAtom,
} from "../../lib/watch/watch-atoms";
import { Needing } from "../attention/Needing";

/** Takes in what is saved in the folders of a project, if it has any. */
export function WatchedFolder() {
  const t = useWords();
  const words = useWatchWords();
  const [isWatching, watch] = useAtom(isWatchingAtom);
  const state = useAtomValue(watchAtom);
  const hasFolder = useAtomValue(openFoldersAtom).length > 0;
  if (!hasFolder) return null;
  return (
    <div className="flex flex-col gap-1">
      <Needing of="watching">
        {(off) => (
          <Switch
            {...off}
            label={t("watch")}
            value={isWatching}
            onChange={watch}
          />
        )}
      </Needing>
      <div className="min-h-5" role="status" aria-label={t("watch.result")}>
        <Text type="supporting">{words(state)}</Text>
      </div>
    </div>
  );
}
