import type { Access } from "@shikanime-studio/sdk/scopes";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useLeaving } from "@shikanime-studio/foundation/use-leaving";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { authClient } from "../../lib/auth-client";
import { FILES_HASH } from "../../lib/sortie/sharing";

/**
 * Asks Accounts to let Sorties do this in someone's name. They come back to
 * the page they are on, with `backTo` in its address.
 */
export function useConnect(access: Access, backTo: string = FILES_HASH) {
  const { isLeaving, leave } = useLeaving();
  return {
    isConnecting: isLeaving,
    connect: () =>
      leave(
        askAuth(() =>
          authClient.linkSocial({
            provider: accessProviderOf(access),
            callbackURL: `${window.location.pathname}${backTo}`,
            errorCallbackURL: window.location.pathname,
          }),
        ),
        nothingOwn,
      ),
  };
}
