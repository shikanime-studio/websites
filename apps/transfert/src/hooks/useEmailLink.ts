import { useToast } from "@astryxdesign/core/Toast";
import { useAtomRefresh } from "@effect/atom-react";
import { addressesIn } from "@shikanime-studio/app/sending/recipients";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../i18n/messages";
import { transfersAtom } from "../lib/transfers-atoms";
import { client } from "../rpc/client";
import { NoTransfer } from "../rpc/contract";

/** Emails a link. Answers whether the server said how it went for each. */
export function useEmailLink(id: string) {
  const t = useWords();
  const toast = useToast();
  const language = useLanguage();
  const refresh = useAtomRefresh(transfersAtom);
  return async (to: readonly string[]): Promise<boolean> => {
    const { addresses } = addressesIn(to.join(" "));
    try {
      await client.emailTransfer(id, { addresses, language });
      return true;
    } catch (error) {
      toast({
        body: t(
          error instanceof NoTransfer ? "emails.noLink" : "emails.noAnswer",
        ),
        type: "error",
      });
      return false;
    } finally {
      refresh();
    }
  };
}
