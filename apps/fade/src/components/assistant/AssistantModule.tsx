import { Dialog } from "@astryxdesign/core";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Capability } from "@shikanime-studio/modules";
import { ClientOnly } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { questionIn } from "../../lib/live/capability-words";
import { answerLiveAtom } from "../../lib/live/live-acts";
import { askingOutsideAtom } from "../../lib/live/live-asking";
import { LiveQuestion } from "../live/LiveQuestion";

/** Asks for a module that an assistant outside of Fade has do something. */
export function AssistantModule() {
  const t = useWords();
  const asking = useAtomValue(askingOutsideAtom);
  const answer = useAtomSet(answerLiveAtom(asking?.id ?? ""));
  return (
    <ClientOnly fallback={null}>
      <Dialog
        aria-label={asking ? questionIn(t, asking.question, asking.name) : ""}
        isOpen={asking !== null}
        // Who closes it did not allow it.
        onOpenChange={(open) => (open ? null : answer("no"))}
      >
        {asking && (
          <LiveQuestion
            key={`${asking.id} ${Capability.keyOf(asking.question.capability)}`}
            name={asking.name}
            onAnswer={answer}
            question={asking.question}
          />
        )}
      </Dialog>
    </ClientOnly>
  );
}
