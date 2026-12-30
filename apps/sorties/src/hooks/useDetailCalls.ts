import type { Exit } from "effect";
import type { MessageKey } from "../i18n/messages";
import type { Guest } from "../lib/sortie/sharing";
import type { CallError } from "./useWhy";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { isFailure } from "effect/Exit";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { Client } from "../rpc/client";
import { useWhy } from "./useWhy";

const mode = { mode: "promiseExit" } as const;

/** Says more of a sortie that exists, and whether that worked. */
export function useDetailCalls({ id, token }: { id: string; token: string }) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const setNotes = useAtomSet(Client.mutation("setNotes"), mode);
  const setGuests = useAtomSet(Client.mutation("setGuests"), mode);
  const reactivityKeys = [{ plan: [token] }, { sortie: [id] }, "sorties"];

  const settle = async (
    call: Promise<Exit.Exit<void, CallError>>,
    done?: MessageKey,
  ): Promise<boolean> => {
    setIsBusy(true);
    const exit = await call;
    setIsBusy(false);
    if (isFailure(exit)) {
      toast({ body: why(exit.cause), type: "error" });
      return false;
    }
    if (done) toast({ body: t(done), type: "info" });
    // The page around has it from its loader.
    await router.invalidate();
    return true;
  };

  return {
    isBusy,
    saveNotes: (notes: string) =>
      settle(
        setNotes({ payload: { token, notes }, reactivityKeys }),
        "notes.saved",
      ),
    saveGuests: (guests: readonly Guest[]) =>
      settle(setGuests({ payload: { token, guests }, reactivityKeys })),
  };
}
