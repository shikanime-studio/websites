import type { Access } from "@shikanime-studio/sdk/scopes";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { Effect, Exit } from "effect";
import { useState } from "react";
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
  const failure = useFailure();
  const toast = useToast();
  const onlineOnly = useOnlineOnly();
  const [isBusy, setIsBusy] = useState(false);

  async function connect() {
    setIsBusy(true);
    const exit = await Effect.runPromiseExit(
      askAuth(() =>
        authClient.linkSocial({
          provider: accessProviderOf(access),
          callbackURL: `${window.location.pathname}${section}`,
          errorCallbackURL: window.location.pathname,
        }),
      ),
    );
    // The page is on its way to Accounts.
    if (Exit.isSuccess(exit)) return;
    setIsBusy(false);
    toast({ body: failure(exit.cause, nothingOwn), type: "error" });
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
