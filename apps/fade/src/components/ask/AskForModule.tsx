import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Capability } from "@shikanime-studio/modules";
import { answerLiveAtom } from "../../lib/live/live-acts";
import { askingInAskAtom } from "../../lib/live/live-asking";
import { LiveQuestion } from "../live/LiveQuestion";

/** What a module needs to do what the assistant asks of it, while it waits. */
export function AskForModule() {
  const asking = useAtomValue(askingInAskAtom);
  const answer = useAtomSet(answerLiveAtom(asking?.id ?? ""));
  if (!asking) return null;
  const { id, name, question } = asking;
  return (
    <LiveQuestion
      key={`${id} ${Capability.keyOf(question.capability)}`}
      {...{ name, question }}
      onAnswer={answer}
    />
  );
}
