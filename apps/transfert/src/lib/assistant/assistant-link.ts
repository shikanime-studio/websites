import { linkAssistant } from "@shikanime-studio/foundation/assistant";
import { make } from "effect/reactivity/Atom";
import { ACCOUNTS_SITE } from "../config";
import { answerAssistant } from "./assistant";

/** Lets an assistant use Transfert, if the user does. */
export const assistantLinkAtom = make((get) =>
  linkAssistant(get, {
    accountsSite: ACCOUNTS_SITE,
    answer: (request, canEdit, registry) =>
      answerAssistant(registry)(request, canEdit),
  }),
);
