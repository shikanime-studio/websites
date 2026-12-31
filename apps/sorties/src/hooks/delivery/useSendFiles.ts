import type { CallError } from "../useWhy";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Effect, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { faultOf, sendFiles } from "../../lib/delivery/send";
import { isRefused } from "../../lib/failures";
import { Client } from "../../rpc/client";
import { useWhy } from "../useWhy";

interface Progress {
  readonly done: number;
  readonly total: number;
}

/** Begins a delivery, sends each file, and says that they are all there. */
function useDeliver(token: string, onProgress: (progress: Progress) => void) {
  const start = useAtomSet(Client.mutation("startDelivery"), {
    mode: "promiseExit",
  });
  const finish = useAtomSet(Client.mutation("finishDelivery"), {
    mode: "promiseExit",
  });
  return async (
    files: readonly File[],
  ): Promise<Exit.Exit<void, CallError>> => {
    const deliveries = { deliveries: [token] };
    const total = files.length;
    onProgress({ done: 1, total });
    const begun = await start({
      payload: {
        token,
        files: files.map(({ name, size }) => ({ name, size })),
      },
      reactivityKeys: [deliveries],
    });
    if (Exit.isFailure(begun)) return begun;
    const { id } = begun.value;
    const sent = await Effect.runPromiseExit(
      sendFiles(id, files, (position) => {
        onProgress({ done: position + 1, total });
      }),
    );
    if (Exit.isFailure(sent)) return sent;
    return finish({
      payload: { id },
      reactivityKeys: [deliveries, "sorties"],
    });
  };
}

/** Sends files to a sortie, and says how that goes and how it went. */
export function useSendFiles({
  token,
  limits,
  onRefused,
}: {
  token: string;
  /** What to name when there are too many files, or one is too large. */
  limits: { count: number; size: string };
  onRefused: () => void;
}) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const [sending, setSending] = useState<Progress | null>(null);
  const deliver = useDeliver(token, setSending);

  async function send(input: File | File[] | null) {
    const files = [input ?? []].flat();
    if (files.length === 0) return;
    const fault = faultOf(files);
    if (fault) {
      toast({
        body: t(fault.key, { ...limits, name: "", ...fault }),
        type: "error",
      });
      return;
    }
    const exit = await deliver(files);
    setSending(null);
    if (Exit.isSuccess(exit)) {
      toast({ body: t("files.sent"), type: "info" });
      return;
    }
    if (isRefused(exit.cause)) onRefused();
    toast({ body: why(exit.cause), type: "error" });
  }

  return { sending, send };
}
