import { useAtom, useAtomSet } from "@effect/atom-react";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Interrupt } from "effect/reactivity/Atom";
import { AnsweringEvent } from "../../lib/requests/answering";
import {
  answeringAtom,
  sendAnswerAtom,
} from "../../lib/requests/answering-atoms";

/** Sends files for a request, once or as often as someone has more. */
export function useAnswering(request: string) {
  const [answering, tell] = useAtom(answeringAtom(request));
  const send = useAtomSet(sendAnswerAtom(request));
  return {
    answering,
    // Other files are another answer.
    choose: (files: readonly File[]) =>
      tell(AnsweringEvent.Choose({ id: randomTransferId(), files })),
    stop: () => {
      send(Interrupt);
      tell(AnsweringEvent.Stop());
    },
    send,
  };
}
