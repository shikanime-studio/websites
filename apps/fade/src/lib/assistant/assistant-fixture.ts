import { make } from "effect/reactivity/AtomRegistry";
import { ownAssistantTools } from "./assistant";
import { ownAssistantToolsAtom } from "./assistant-tools";

/** What the page gives an assistant to start with. */
export const registryWithTools = () =>
  make({ initialValues: [[ownAssistantToolsAtom, ownAssistantTools]] });
