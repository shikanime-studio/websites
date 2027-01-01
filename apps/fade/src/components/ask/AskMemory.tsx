import { useAtomMount, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { askAtom, isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { answererAtom } from "../../lib/ask/ask-model";
import { conversationAtom } from "../../lib/ask/conversation-atom";

/**
 * Keeps what was said once someone asks, and lets an answer go on while another
 * tab is in front of the chat, or another page is open.
 */
export function AskMemory() {
  const isOpen = useAtomValue(isAskOpenAtom);
  return isOpen ? <OfAnswerer /> : null;
}

function OfAnswerer() {
  const { _tag } = useAtomValue(answererAtom(useLanguage()));
  return _tag === "BuiltIn" || _tag === "Provider" ? <Remembering /> : null;
}

function Remembering() {
  useAtomMount(conversationAtom(useLanguage()));
  useAtomMount(askAtom);
  return null;
}
