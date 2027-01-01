import { askAuth } from "@shikanime-studio/foundation/failure";
import { useLeaving } from "@shikanime-studio/foundation/use-leaving";
import { Effect } from "effect";
import { useWords } from "../i18n/messages";
import { authClient } from "../lib/auth-client";
import { StorageAddress } from "../lib/storage/storage-address";

/** Whatever went wrong, the way out is the same. */
const askGoogle = askAuth(() =>
  authClient.linkSocial({
    provider: "google",
    callbackURL: StorageAddress,
    errorCallbackURL: `${StorageAddress}&google=refused`,
  }),
).pipe(Effect.mapError(() => "refused" as const));

/** Asks Google to keep files in someone's drive, and comes back here. */
export function useConnectGoogle() {
  const t = useWords();
  const { isLeaving, leave } = useLeaving();
  return {
    connect: () => leave(askGoogle, () => t("storage.refused")),
    isConnecting: isLeaving,
  };
}
