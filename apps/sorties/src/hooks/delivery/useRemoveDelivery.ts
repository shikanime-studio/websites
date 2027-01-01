import { useAtomSet } from "@effect/atom-react";
import { Exit } from "effect";
import { isRefused } from "../../lib/failures";
import { Client } from "../../rpc/client";
import { useSettle } from "../useSettle";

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
  const { isBusy, settle } = useSettle();
  const removeDelivery = useAtomSet(Client.mutation("removeDelivery"), {
    mode: "promiseExit",
  });

  async function remove() {
    const exit = await settle(
      removeDelivery({
        payload: { id },
        reactivityKeys: [{ deliveries: [token] }],
      }),
    );
    if (Exit.isFailure(exit) && isRefused(exit.cause)) onRefused();
  }

  return { isRemoving: isBusy, remove };
}
