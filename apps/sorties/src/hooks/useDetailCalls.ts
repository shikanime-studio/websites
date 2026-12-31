import type { Exit } from "effect";
import type { Guest } from "../lib/sortie/sharing";
import type { CallError } from "./useWhy";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { isFailure } from "effect/Exit";
import { useState } from "react";
import { Client } from "../rpc/client";
import { useWhy } from "./useWhy";

const mode = { mode: "promiseExit" } as const;

/** Says more of a sortie that exists, and whether that worked. */
export function useDetailCalls(token: string) {
  const why = useWhy();
  const toast = useToast();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const setGuests = useAtomSet(Client.mutation("setGuests"), mode);
  const reactivityKeys = [{ plan: [token] }, "sorties"];

  const settle = async (
    call: Promise<Exit.Exit<void, CallError>>,
  ): Promise<boolean> => {
    setIsBusy(true);
    const exit = await call;
    setIsBusy(false);
    if (isFailure(exit)) {
      toast({ body: why(exit.cause), type: "error" });
      return false;
    }
    // The page around has it from its loader.
    await router.invalidate();
    return true;
  };

  return {
    isBusy,
    saveGuests: (guests: readonly Guest[]) =>
      settle(setGuests({ payload: { token, guests }, reactivityKeys })),
  };
}
