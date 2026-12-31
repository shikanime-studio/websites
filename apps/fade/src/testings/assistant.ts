import { make } from "effect/reactivity/AtomRegistry";
import { ownAssistantTools } from "../lib/assistant/assistant";
import { ownAssistantToolsAtom } from "../lib/assistant/assistant-tools";

/** What the page gives an assistant to start with. */
export const registryWithTools = () =>
  make({ initialValues: [[ownAssistantToolsAtom, ownAssistantTools]] });
