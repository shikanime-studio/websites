import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";

/** Asks Accounts to let Reiya see someone's sorties, and comes back here. */
export function ConnectSorties() {
  const t = useWords();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const [isBusy, setIsBusy] = useState(false);

  async function connect() {
    setIsBusy(true);
    const { error } = await authClient.linkSocial({
      provider: accessProviderOf("sorties"),
      callbackURL: window.location.pathname,
      errorCallbackURL: window.location.pathname,
    });
    // Otherwise the page is on its way to Accounts.
    if (!error) return;
    setIsBusy(false);
    toast({ body: t("sorties.connectFailed"), type: "error" });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-secondary text-sm">{t("sorties.connectHint")}</p>
      <Button
        isLoading={isBusy}
        label={t("sorties.connect")}
        {...onlineOnly}
        onClick={() => {
          void connect();
        }}
        variant="secondary"
      />
    </div>
  );
}
