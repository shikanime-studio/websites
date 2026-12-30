import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Exit } from "effect";
import { useState } from "react";
import { isRefused } from "../../lib/failures";
import { Client } from "../../rpc/client";
import { useWhy } from "../useWhy";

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
  const why = useWhy();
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
    if (isRefused(exit.cause)) onRefused();
    toast({ body: why(exit.cause), type: "error" });
  }

  return { isRemoving, remove };
}
