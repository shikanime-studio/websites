import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import { useAtom, useAtomMount, useAtomSet } from "@effect/atom-react";
import { SendStep } from "@shikanime-studio/foundation/sending/files";
import * as Machine from "@shikanime-studio/std/machine";
import { Cause, Exit } from "effect";
import { Interrupt } from "effect/reactivity/Atom";
import { useState } from "react";
import { keptAtom, sendPhotosAtom } from "../../lib/sorties/send-photos";
import { next, Sending, SendingEvent } from "../../lib/sorties/sending";

const sendingAtom = () =>
  Machine.make<Sending, SendingEvent>({
    initial: Sending.Choosing({ cause: null }),
    next,
  });

/** Sending the chosen photos to a sortie. Closing the window ends it. */
export function useSendPhotos(count: number) {
  useAtomMount(keptAtom);
  const [ownAtom] = useState(sendingAtom);
  const [sending, tell] = useAtom(ownAtom);
  const send = useAtomSet(sendPhotosAtom, { mode: "promiseExit" });

  const sendTo = async (sortie: SortieChoice) => {
    const step = SendStep.Preparing({ done: 0, total: count });
    tell(SendingEvent.Start({ step }));
    const report = (step: SendStep) => tell(SendingEvent.Progress({ step }));
    const exit = await send({ sortie, report });
    tell(
      Exit.match(exit, {
        onSuccess: () => SendingEvent.Finish({ sortie }),
        onFailure: (cause) =>
          Cause.hasInterruptsOnly(cause)
            ? SendingEvent.Stop()
            : SendingEvent.Fail({ cause }),
      }),
    );
  };
  return {
    sending,
    sendTo,
    stop: () => {
      tell(SendingEvent.Stop());
      void send(Interrupt);
    },
  };
}
