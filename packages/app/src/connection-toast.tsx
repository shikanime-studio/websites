import { useToast } from "@astryxdesign/core/Toast";
import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useEffect, useEffectEvent } from "react";

/** Says once that the connection is gone. It leaves early when it is back. */
export function ConnectionToast() {
  const words = useStudioWords();
  const toast = useToast();
  const isOnline = useIsOnline();
  const say = useEffectEvent(() =>
    toast({ body: words.connectionLost, uniqueID: "connection" }),
  );
  useEffect(() => (isOnline ? undefined : say()), [isOnline]);
  return null;
}
