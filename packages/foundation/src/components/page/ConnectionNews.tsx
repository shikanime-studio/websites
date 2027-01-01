import { useToast } from "@astryxdesign/core/Toast";
import { useIsOnline } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useEffect, useEffectEvent } from "react";
import { CONNECTION_TOAST } from "../../toast-ids";

/**
 * Says once that the connection is gone, and takes it back when there is one
 * again. What needs it is greyed for as long as that lasts, and says so there.
 */
export function ConnectionNews() {
  const words = useStudioWords();
  const toast = useToast();
  const isOnline = useIsOnline();
  const tell = useEffectEvent(() =>
    toast({
      body: `${words.connectionLost} ${words.connectionLostHelp}`,
      uniqueID: CONNECTION_TOAST,
    }),
  );
  useEffect(() => (isOnline ? undefined : tell()), [isOnline]);
  return null;
}
