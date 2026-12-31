import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Exit, Option } from "effect";
import { value } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { deliverAtom } from "../../lib/delivery/deliver-atoms";
import { faultOf } from "../../lib/delivery/send";
import { isRefused } from "../../lib/failures";
import { useWhy } from "../useWhy";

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
  const [delivery, deliver] = useAtom(deliverAtom(token), {
    mode: "promiseExit",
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
    const exit = await deliver(files);
    if (Exit.isSuccess(exit)) {
      toast({ body: t("files.sent"), type: "info" });
      return;
    }
    if (isRefused(exit.cause)) onRefused();
    toast({ body: why(exit.cause), type: "error" });
  }

  return {
    sending: delivery.waiting ? Option.getOrNull(value(delivery)) : null,
    send,
  };
}
