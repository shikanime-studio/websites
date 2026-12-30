import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";

/** Asks Accounts to let Transfert see the projects, and comes back here. */
export function ConnectProjects({ address }: { address: string }) {
  const t = useWords();
  const toast = useToast();
  const [isBusy, setIsBusy] = useState(false);
  const connect = async () => {
    setIsBusy(true);
    const { error } = await authClient.linkSocial({
      provider: accessProviderOf("fade-projects"),
      callbackURL: address,
      errorCallbackURL: address,
    });
    // Otherwise the page is on its way to Accounts.
    if (!error) return;
    setIsBusy(false);
    toast({ body: t("projects.connectFailed"), type: "error" });
  };
  return (
    <div className="flex flex-col items-start gap-3">
      <Text size="sm">{t("projects.connectHint")}</Text>
      <Button
        isLoading={isBusy}
        label={t("projects.connect")}
        onClick={() => void connect()}
        variant="secondary"
      />
    </div>
  );
}
