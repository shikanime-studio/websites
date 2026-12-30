import { useToast } from "@astryxdesign/core/Toast";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";
import { StorageAddress } from "../lib/storage/storage-address";

/** Asks Google to keep files in someone's drive, and comes back here. */
export function useConnectGoogle() {
  const t = useWords();
  const toast = useToast();
  const [isConnecting, setIsConnecting] = useState(false);
  const connect = async () => {
    setIsConnecting(true);
    const { error } = await authClient.linkSocial({
      provider: "google",
      callbackURL: StorageAddress,
      errorCallbackURL: `${StorageAddress}&google=refused`,
    });
    // Otherwise the page is on its way to Google.
    if (!error) return;
    setIsConnecting(false);
    toast({ body: t("storage.refused"), type: "error" });
  };
  return { connect, isConnecting };
}
