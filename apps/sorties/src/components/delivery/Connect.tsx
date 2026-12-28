import type { Access } from "@shikanime-studio/app/access/scopes";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { useOnlineOnly } from "@shikanime-studio/app/use-online-only";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";
import { MORE_HASH } from "../../lib/sortie/sharing";

/** Asks Accounts to let Sorties do this in someone's name. */
export function Connect({
  access,
  hint,
  label,
  section = MORE_HASH,
}: {
  access: Access;
  hint: string;
  label: string;
  /** The part of the page to come back to. */
  section?: string;
}) {
  const t = useWords();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const [isBusy, setIsBusy] = useState(false);

  async function connect() {
    setIsBusy(true);
    const { error } = await authClient.linkSocial({
      provider: accessProviderOf(access),
      callbackURL: `${window.location.pathname}${section}`,
      errorCallbackURL: window.location.pathname,
    });
    // Otherwise the page is on its way to Accounts.
    if (!error) return;
    setIsBusy(false);
    toast({ body: t("files.connectFailed"), type: "error" });
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-secondary text-sm">{hint}</p>
      <Button
        isLoading={isBusy}
        label={label}
        {...onlineOnly}
        onClick={() => {
          void connect();
        }}
        variant="secondary"
      />
    </div>
  );
}
