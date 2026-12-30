import { useAtomRefresh } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { addressesIn } from "@shikanime-studio/transfert-sdk/recipients";
import { transfersAtom } from "../lib/transfers-atoms";
import { client } from "../rpc/client";
import { useAttempt } from "./useAttempt";

/** Emails a link. Answers whether the server said how it went for each. */
export function useEmailLink(id: string) {
  const attempt = useAttempt();
  const language = useLanguage();
  const refresh = useAtomRefresh(transfersAtom);
  return async (to: readonly string[]): Promise<boolean> => {
    const { addresses } = addressesIn(to.join(" "));
    const isTold = await attempt(
      client.emailTransfer(id, { addresses, language }),
    );
    refresh();
    return isTold;
  };
}
