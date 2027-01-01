import { linkAssistant } from "@shikanime-studio/foundation/assistant";
import { ACCOUNTS_SITE } from "../config";
import { runtime } from "../files/files-atoms";
import { answerAssistant } from "./assistant";

/** Lets an assistant use Boites, if the user does. */
export const assistantLinkAtom = runtime.atom((get) =>
  linkAssistant(get, {
    accountsSite: ACCOUNTS_SITE,
    answer: (request, canEdit, registry) =>
      answerAssistant(registry)(request, canEdit),
  }),
);
