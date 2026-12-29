import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { Client } from "../../rpc/client";
import { NotConnected } from "../../rpc/contract";

/** Takes back files that were sent. */
export function useRemoveDelivery({
  id,
  token,
  onRefused,
}: {
  id: string;
  token: string;
  onRefused: () => void;
}) {
  const t = useWords();
  const toast = useToast();
  const [isRemoving, setIsRemoving] = useState(false);
  const removeDelivery = useAtomSet(Client.mutation("removeDelivery"), {
    mode: "promiseExit",
  });

  async function remove() {
    setIsRemoving(true);
    const exit = await removeDelivery({
      payload: { id },
      reactivityKeys: [{ deliveries: [token] }],
    });
    setIsRemoving(false);
    if (Exit.isSuccess(exit)) return;
    if (Cause.squash(exit.cause) instanceof NotConnected) onRefused();
    toast({ body: t("files.removeFailed"), type: "error" });
  }

  return { isRemoving, remove };
}
