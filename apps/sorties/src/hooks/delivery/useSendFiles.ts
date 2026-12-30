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

/** Begins a delivery, sends each file, and says that they are all there. */
export function useSendFiles({
  sortieId,
  token,
  limits,
  onRefused,
}: {
  sortieId: string;
  token: string;
  /** What to name when there are too many files, or one is too large. */
  limits: { count: number; size: string };
  onRefused: () => void;
}) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const [sending, setSending] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const start = useAtomSet(Client.mutation("startDelivery"), {
    mode: "promiseExit",
  });
  const finish = useAtomSet(Client.mutation("finishDelivery"), {
    mode: "promiseExit",
  });

  const deliver = async (
    files: readonly File[],
  ): Promise<Exit.Exit<void, CallError>> => {
    const deliveries = { deliveries: [token] };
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
        setSending({ done: position + 1, total: files.length });
      }),
    );
    if (Exit.isFailure(sent)) return sent;
    return finish({
      payload: { id },
      reactivityKeys: [deliveries, { sortie: [String(sortieId)] }, "sorties"],
    });
  };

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
    setSending({ done: 1, total: files.length });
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
