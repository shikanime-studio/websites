import type { Access } from "@shikanime-studio/sdk/scopes";
import { useToast } from "@astryxdesign/core/Toast";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { Effect, Exit } from "effect";
import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import { FILES_HASH } from "../../lib/sortie/sharing";

/**
 * Asks Accounts to let Sorties do this in someone's name. They come back to
 * the page they are on, with `backTo` in its address.
 */
export function useConnect(access: Access, backTo: string = FILES_HASH) {
  const failure = useFailure();
  const toast = useToast();
  const [isBusy, setIsBusy] = useState(false);

  async function connect() {
    setIsBusy(true);
    const exit = await Effect.runPromiseExit(
      askAuth(() =>
        authClient.linkSocial({
          provider: accessProviderOf(access),
          callbackURL: `${window.location.pathname}${backTo}`,
          errorCallbackURL: window.location.pathname,
        }),
      ),
    );
    // The page is on its way to Accounts.
    if (Exit.isSuccess(exit)) return;
    setIsBusy(false);
    toast({ body: failure(exit.cause, nothingOwn), type: "error" });
  }

  return { isConnecting: isBusy, connect };
}
