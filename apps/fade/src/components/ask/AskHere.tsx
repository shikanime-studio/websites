import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useIsTouchOnly } from "../../hooks/useIsTouchOnly";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { keptAtom } from "../../lib/ask/accounts";
import { makerOf } from "../../lib/ask/answerer";
import { answererAtom, answeringIdsAtom } from "../../lib/ask/ask-model";
import { companionAtom } from "../../lib/ask/companion";
import { ComputerId } from "../../lib/ask/own-answering";
import { AskChat } from "./AskChat";
import { WithModel } from "./WithModel";

/** The chat, or what it takes to have one. */
export function AskHere() {
  const answerer = useAtomValue(answererAtom(useLanguage()));
  const { lookers } = useAtomValue(keptAtom);
  const isOnPhone = useIsTouchOnly();
  const hasKey = useAtomValue(companionAtom)._tag !== "SignedOut";
  const isOn = useAtomValue(answeringIdsAtom).includes(ComputerId);
  const maker = makerOf(answerer);
  const isLooking = maker !== null && lookers?.includes(maker);
  return (
    <WithModel
      canConnect={hasKey && isOn && !isOnPhone}
      search={useWorkspaceSearch()}
      sent={isLooking ? "ask.aboutLooking" : "ask.aboutKey"}
    >
      {(answering) => <AskChat {...answering} />}
    </WithModel>
  );
}
