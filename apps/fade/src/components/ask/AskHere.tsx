import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { keptAtom } from "../../lib/ask/accounts";
import { answererAtom } from "../../lib/ask/ask-model";
import { AskChat } from "./AskChat";
import { WithModel } from "./WithModel";

/** The chat, or what it takes to have one. */
export function AskHere() {
  const answerer = useAtomValue(answererAtom(useLanguage()));
  const { lookers } = useAtomValue(keptAtom);
  const isLooking =
    answerer._tag === "Provider" &&
    lookers?.includes(answerer.account.provider);
  return (
    <WithModel
      search={useWorkspaceSearch()}
      sent={isLooking ? "ask.aboutLooking" : "ask.aboutKey"}
    >
      {(answering) => <AskChat {...answering} />}
    </WithModel>
  );
}
