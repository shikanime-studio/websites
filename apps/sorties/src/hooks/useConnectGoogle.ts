import { useToast } from "@astryxdesign/core/Toast";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";

/** Asks Google for more rights, and comes back to this page. */
export function useConnectGoogle() {
  const t = useWords();
  const toast = useToast();
  return async (scopes: string[]) => {
    const { error } = await authClient.linkSocial({
      provider: "google",
      scopes,
      callbackURL: window.location.pathname,
      errorCallbackURL: window.location.pathname,
    });
    if (!error) return;
    const body = refusalOf(error, t("plan.connectFailed"));
    toast({ body, type: "error" });
  };
}
