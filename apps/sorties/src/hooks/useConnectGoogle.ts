import { useToast } from "@astryxdesign/core/Toast";
import { askAuth, nothingOwn } from "@shikanime-studio/foundation/failure";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect, Exit } from "effect";
import { authClient } from "../lib/auth-client";

/** Asks Google for more rights, and comes back to this page. */
export function useConnectGoogle() {
  const failure = useFailure();
  const toast = useToast();
  return async (scopes: string[]) => {
    const exit = await Effect.runPromiseExit(
      askAuth(() =>
        authClient.linkSocial({
          provider: "google",
          scopes,
          callbackURL: window.location.pathname,
          errorCallbackURL: window.location.pathname,
        }),
      ),
    );
    if (Exit.isSuccess(exit)) return;
    toast({ body: failure(exit.cause, nothingOwn), type: "error" });
  };
}
