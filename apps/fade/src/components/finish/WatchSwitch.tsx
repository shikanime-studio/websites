import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioOff } from "@shikanime-studio/design";
import { useWatchOff } from "../../hooks/watch/useWatchOff";
import { useWatchWords } from "../../hooks/watch/useWatchWords";
import { useWords } from "../../i18n/messages";
import { isWatchingAtom, watchAtom } from "../../lib/watch/watch-atoms";

/** Takes in photos as they come, and gives them the preset and the crop. */
export function WatchSwitch() {
  const t = useWords();
  const words = useWatchWords();
  const [isWatching, watch] = useAtom(isWatchingAtom);
  const state = useAtomValue(watchAtom);
  return (
    <>
      <StudioOff reason={useWatchOff()}>
        {(off) => (
          <Switch
            {...off}
            label={t("watch")}
            value={isWatching}
            onChange={watch}
          />
        )}
      </StudioOff>
      <div className="min-h-5" role="status" aria-label={t("watch.result")}>
        <Text type="supporting">{words(state)}</Text>
      </div>
    </>
  );
}
