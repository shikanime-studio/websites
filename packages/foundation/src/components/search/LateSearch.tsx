import type { ComponentType } from "react";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { useEffect, useEffectEvent, useState } from "react";
import { isSearchingAtom } from "../../search/search-atoms";

/**
 * Loads the search when it is first opened, so that a page to read does not
 * wait for it. Without an answer the page stays as it is, and says so. The next
 * opening tries again.
 */
export function LateSearch({
  load,
}: {
  load: () => Promise<{ readonly default: ComponentType }>;
}) {
  const [isOpen, setOpen] = useAtom(isSearchingAtom);
  const [loaded, setLoaded] = useState<{ Search: ComponentType }>();
  const words = useStudioWords();
  const isOnline = useIsOnline();
  const toast = useToast();
  const giveUp = useEffectEvent(() => {
    setOpen(false);
    toast({ body: isOnline ? words.failedNoAnswer : words.failedOffline });
  });
  const begin = useEffectEvent(() =>
    Effect.tryPromise(load).pipe(
      Effect.match({
        onFailure: () => giveUp(),
        onSuccess: (module) => setLoaded({ Search: module.default }),
      }),
      Effect.runFork,
    ),
  );
  const isNeeded = isOpen && loaded === undefined;
  useEffect(() => {
    if (isNeeded) begin();
  }, [isNeeded]);
  return loaded ? <loaded.Search /> : null;
}
