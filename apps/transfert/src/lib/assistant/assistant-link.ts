import { linkAssistant } from "@shikanime-studio/foundation/assistant";
import { make } from "effect/reactivity/Atom";
import { answerAssistant } from "./assistant";

/** Lets an assistant use Transfert, if the user does. */
export const assistantLinkAtom = make((get) =>
  linkAssistant(get, {
    answer: (request, canEdit, registry) =>
      answerAssistant(registry)(request, canEdit),
  }),
);
