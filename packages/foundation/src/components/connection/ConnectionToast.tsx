import { useToast } from "@astryxdesign/core/Toast";
import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useEffect, useEffectEvent } from "react";
import { CONNECTION_TOAST } from "../../toast-ids";

/** Says once that the connection is gone. It leaves early when it is back. */
export function ConnectionToast() {
  const words = useStudioWords();
  const toast = useToast();
  const isOnline = useIsOnline();
  const say = useEffectEvent(() =>
    toast({ body: words.connectionLost, uniqueID: CONNECTION_TOAST }),
  );
  useEffect(() => (isOnline ? undefined : say()), [isOnline]);
  return null;
}
