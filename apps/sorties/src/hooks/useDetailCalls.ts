import type { Guest } from "../lib/sortie/sharing";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { Exit } from "effect";
import { Client } from "../rpc/client";
import { useSettle } from "./useSettle";

/** Says more of a sortie that exists, and whether that worked. */
export function useDetailCalls(token: string) {
  const router = useRouter();
  const { isBusy, settle } = useSettle();
  const setGuests = useAtomSet(Client.mutation("setGuests"), {
    mode: "promiseExit",
  });
  return {
    isBusy,
    saveGuests: async (guests: readonly Guest[]): Promise<boolean> => {
      const exit = await settle(
        setGuests({
          payload: { token, guests },
          reactivityKeys: [{ plan: [token] }, "sorties"],
        }),
      );
      if (Exit.isFailure(exit)) return false;
      // The page around has it from its loader.
      await router.invalidate();
      return true;
    },
  };
}
