import { linkAssistant } from "@shikanime-studio/foundation/assistant";
import { editsRuntime } from "../edits/edit-session";
import { toldToolsAtom } from "./ability-atoms";
import { answerAssistant } from "./assistant";

/** Lets an assistant at the photos of the open folder, if the user does. */
export const assistantLinkAtom = editsRuntime.atom((get) =>
  linkAssistant(get, {
    tools: toldToolsAtom,
    answer: (request, canEdit, registry) =>
      answerAssistant(request, registry, canEdit),
  }),
);
