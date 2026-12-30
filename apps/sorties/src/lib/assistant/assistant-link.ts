import { linkAssistant } from "@shikanime-studio/foundation/assistant";
import { Client } from "../../rpc/client";
import { answerAssistant } from "./assistant";

/** Lets an assistant use Sorties, if the user does. */
export const assistantLinkAtom = Client.runtime.atom((get) =>
  linkAssistant(get, {
    answer: (request, canEdit, registry) =>
      answerAssistant(registry)(request, canEdit),
  }),
);
