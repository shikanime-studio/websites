import type { Common } from "@shikanime-studio/foundation/failure";
import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import type { SortieFailure } from "../../lib/sorties/failures";
import { useAtom, useAtomMount } from "@effect/atom-react";
import { SendStep } from "@shikanime-studio/foundation/sending/files";
import { Cause, Exit } from "effect";
import { Interrupt } from "effect/reactivity/Atom";
import { useState } from "react";
import { keptAtom, sendPhotosAtom } from "../../lib/sorties/send-photos";

type SendCause = Cause.Cause<SortieFailure | Common>;

/** Sending the chosen photos to a sortie. Closing the window ends it. */
export function useSendPhotos(count: number) {
  useAtomMount(keptAtom);
  const [{ waiting: isSending }, send] = useAtom(sendPhotosAtom, {
    mode: "promiseExit",
  });
  const [step, setStep] = useState<SendStep | null>(null);
  const [cause, setCause] = useState<SendCause | null>(null);
  const [sentTo, setSentTo] = useState<SortieChoice | null>(null);

  const sendTo = async (sortie: SortieChoice) => {
    setCause(null);
    setStep(SendStep.Preparing({ done: 0, total: count }));
    const exit = await send({ sortie, report: setStep });
    if (Exit.isSuccess(exit)) setSentTo(sortie);
    else if (!Cause.hasInterruptsOnly(exit.cause)) setCause(exit.cause);
  };
  return {
    cause,
    sentTo,
    sendTo,
    step: isSending ? step : null,
    stop: () => void send(Interrupt),
  };
}
