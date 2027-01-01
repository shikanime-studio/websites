import { linkAssistant } from "@shikanime-studio/foundation/assistant";
import { make } from "effect/reactivity/Atom";
import { SITE } from "../config";
import { answerAssistant } from "./assistant";

/** Lets an assistant use Accounts, if the user does. */
export const assistantLinkAtom = make((get) =>
  linkAssistant(get, {
    accountsSite: SITE,
    answer: (request, canEdit, registry) =>
      answerAssistant(registry)(request, canEdit),
  }),
);
