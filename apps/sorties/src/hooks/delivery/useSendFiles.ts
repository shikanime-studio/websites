import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Effect } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { faultOf, FileNotSent, sendFiles } from "../../lib/delivery/send";
import { Client } from "../../rpc/client";
import { NotConnected, TransfertFull } from "../../rpc/contract";

const isRefusal = (error: unknown) =>
  error instanceof NotConnected ||
  (error instanceof FileNotSent && error.status === 403);

/** Begins a delivery, sends each file, and says that they are all there. */
export function useSendFiles({
  sortieId,
  token,
  limits,
  onRefused,
}: {
  sortieId: number;
  token: string;
  /** What to name when there are too many files, or one is too large. */
  limits: { count: number; size: string };
  onRefused: () => void;
}) {
  const t = useWords();
  const toast = useToast();
  const [sending, setSending] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const start = useAtomSet(Client.mutation("startDelivery"), {
    mode: "promise",
  });
  const finish = useAtomSet(Client.mutation("finishDelivery"), {
    mode: "promise",
  });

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
    const total = files.length;
    setSending({ done: 1, total });
    const deliveries = { deliveries: [token] };
    try {
      const { id } = await start({
        payload: {
          token,
          files: files.map(({ name, size }) => ({ name, size })),
        },
        reactivityKeys: [deliveries],
      });
      await Effect.runPromise(
        sendFiles(id, files, (position) => {
          setSending({ done: position + 1, total });
        }),
      );
      await finish({
        payload: { id },
        reactivityKeys: [deliveries, { sortie: [String(sortieId)] }, "sorties"],
      });
      toast({ body: t("files.sent"), type: "info" });
    } catch (error) {
      if (isRefusal(error)) onRefused();
      toast({
        body: t(error instanceof TransfertFull ? "files.full" : "files.failed"),
        type: "error",
      });
    } finally {
      setSending(null);
    }
  }

  return { sending, send };
}
