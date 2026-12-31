import { Button } from "@astryxdesign/core/Button";
import { askAuth } from "@shikanime-studio/foundation/failure";
import { useLeaving } from "@shikanime-studio/foundation/use-leaving";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";

/** Whatever went wrong, trying again is what helps. */
const askAccounts = askAuth(() =>
  authClient.linkSocial({
    provider: accessProviderOf("sorties"),
    callbackURL: window.location.pathname,
    errorCallbackURL: window.location.pathname,
  }),
).pipe(Effect.mapError(() => "failed" as const));

/** Asks Accounts to let Reiya see someone's sorties, and comes back here. */
export function ConnectSorties() {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isLeaving, leave } = useLeaving();

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-secondary text-sm">{t("sorties.connectHint")}</p>
      <Button
        isLoading={isLeaving}
        label={t("sorties.connect")}
        {...onlineOnly}
        onClick={() => {
          void leave(askAccounts, () => t("sorties.connectFailed"));
        }}
        variant="secondary"
      />
    </div>
  );
}
